-- Reversa: vuelve las cuatro funciones a como estaban y saca la fecha del precio.

create or replace function public.insumos_reglas()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.unidad_de_uso is distinct from old.unidad_de_uso
     and exists (select 1 from public.renglones_de_receta r where r.insumo_id = new.id) then
    raise exception 'Ese insumo ya esta en una receta: no cambia en que se mide'
      using errcode = 'PI303';
  end if;
  return new;
end;
$$;

create or replace function public.costo_de_insumos_comprados()
returns table(insumo_id uuid, costo_por_unidad numeric, origen text, fecha_origen date)
language sql stable set search_path to '' as $$
  select i.id,
         coalesce(ultima.costo, round(ref.precio_referencia_centavos / ref.contenido, 6)),
         case when ultima.costo is not null then 'compra'
              when ref.id is not null then 'referencia' end,
         ultima.fecha
    from public.insumos i
    left join lateral (
      select round(r.precio_unitario_centavos / f.contenido, 6) as costo, c.fecha
        from public.renglones_de_compra r
        join public.compras c on c.id = r.compra_id
        join public.formas_de_compra f on f.id = r.forma_de_compra_id
       where f.insumo_id = i.id and c.estado = 'recibida' and not c.anulado
         and r.precio_unitario_centavos > 0 and r.cantidad > 0
       order by c.fecha desc, c.fecha_creacion desc, r.fecha_creacion desc
       limit 1
    ) ultima on true
    left join lateral (
      select pf.id, pf.precio_referencia_centavos, f.contenido
        from public.proveedores_de_formas pf
        join public.formas_de_compra f on f.id = pf.forma_de_compra_id
        join public.proveedores p on p.id = pf.proveedor_id
       where f.insumo_id = i.id and f.activo and pf.activo and p.activo
         and pf.precio_referencia_centavos is not null
       order by pf.fecha_actualizacion desc, pf.fecha_creacion desc
       limit 1
    ) ref on true;
$$;

create or replace function public.proveedores_de_formas_reglas()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.proveedores p
                  where p.id = new.proveedor_id and p.local_id = new.local_id)
     or not exists (select 1 from public.formas_de_compra f
                     where f.id = new.forma_de_compra_id and f.local_id = new.local_id) then
    raise exception 'Ese proveedor o esa forma de compra no esta disponible' using errcode = 'PI301';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.formas_de_compra f
                                       where f.id = new.forma_de_compra_id and f.activo) then
    raise exception 'Reactiva primero la forma de compra' using errcode = 'PI304';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.proveedores p
                                       where p.id = new.proveedor_id and p.activo) then
    raise exception 'Reactiva primero el proveedor' using errcode = 'PI305';
  end if;
  return new;
end;
$$;

drop trigger if exists auditar on public.proveedores_de_formas;
create trigger auditar after insert or update on public.proveedores_de_formas
  for each row execute function public.auditar();
alter table public.proveedores_de_formas drop column if exists fecha_del_precio;

create or replace function public.menu_escribir_producto(el_local uuid, datos jsonb)
returns uuid language plpgsql security definer set search_path to '' as $$
declare
  el_producto uuid := nullif(datos ->> 'id', '')::uuid;
  la_categoria uuid := (datos ->> 'categoria_id')::uuid;
  anterior uuid;
  siguiente integer;
begin
  if not exists (select 1 from public.categorias c
                  where c.id = la_categoria and c.local_id = el_local and c.activo) then
    raise exception 'La categoria no existe o esta desactivada' using errcode = 'PM106';
  end if;
  select coalesce(max(p.orden) + 1, 0) into siguiente
    from public.productos p where p.categoria_id = la_categoria;
  if el_producto is null then
    insert into public.productos (local_id, categoria_id, nombre, descripcion, etiqueta, orden)
    values (el_local, la_categoria, datos ->> 'nombre', nullif(datos ->> 'descripcion', ''),
            nullif(datos ->> 'etiqueta', '')::public.etiqueta_de_producto, siguiente)
    returning id into el_producto;
    return el_producto;
  end if;
  select p.categoria_id into anterior
    from public.productos p where p.id = el_producto and p.local_id = el_local and p.activo;
  if not found then
    raise exception 'No encontramos ese producto' using errcode = 'PM100';
  end if;
  update public.productos
     set categoria_id = la_categoria, nombre = datos ->> 'nombre',
         descripcion = nullif(datos ->> 'descripcion', ''),
         etiqueta = nullif(datos ->> 'etiqueta', '')::public.etiqueta_de_producto,
         orden = case when anterior = la_categoria then orden else siguiente end
   where id = el_producto;
  return el_producto;
end
$$;
