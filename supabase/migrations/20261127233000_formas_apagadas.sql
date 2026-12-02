-- Un producto puede no venderse en alguna forma de su categoria: un cafe que va solo en Grande
-- (Santiago, 2026-11-27, pedido 132). La forma apagada no se vende, no sale en la carta ni en
-- Costos. Se apagan de entrada las formas sin precio de los productos que tienen alguno.

create table if not exists public.formas_apagadas (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  producto_id uuid not null references public.productos (id),
  presentacion_id uuid not null references public.presentaciones (id),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  constraint formas_apagadas_unicas unique (producto_id, presentacion_id)
);

create index if not exists formas_apagadas_local on public.formas_apagadas (local_id);

drop trigger if exists marcar_actualizacion on public.formas_apagadas;
create trigger marcar_actualizacion before update on public.formas_apagadas
  for each row execute function public.marcar_actualizacion();
drop trigger if exists auditar on public.formas_apagadas;
create trigger auditar after insert or update on public.formas_apagadas
  for each row execute function public.auditar();

alter table public.formas_apagadas enable row level security;
revoke all on table public.formas_apagadas from anon, authenticated;
-- Se escribe solo con menu_guardar_producto.
grant select on table public.formas_apagadas to authenticated;

drop policy if exists "formas_apagadas: el admin activo ve las de su local" on public.formas_apagadas;
create policy "formas_apagadas: el admin activo ve las de su local" on public.formas_apagadas
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

create or replace function public.forma_apagada(el_producto uuid, la_presentacion uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.formas_apagadas fa
     where fa.producto_id = el_producto and fa.presentacion_id = la_presentacion and fa.activo
  )
$$;

-- Tiene precio si alguna forma que vende tiene uno propio o el compartido.
create or replace function public.tiene_precio(el_producto uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.productos p
      join public.presentaciones pre on pre.categoria_id = p.categoria_id and pre.activo
      join public.precios pr on pr.presentacion_id = pre.id and pr.activo
       and (pr.producto_id = p.id or pr.producto_id is null)
     where p.id = el_producto and not public.forma_apagada(p.id, pre.id)
  )
$$;

-- Las que llegan quedan apagadas, sin su precio propio; las demas se vuelven a prender.
create or replace function public.menu_escribir_formas_apagadas(
  el_local uuid, el_producto uuid, lista jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ids uuid[] := array(select (value #>> '{}')::uuid from jsonb_array_elements(coalesce(lista, '[]'::jsonb)));
  la_presentacion uuid;
begin
  foreach la_presentacion in array ids loop
    if not exists (
      select 1 from public.presentaciones pre
        join public.productos p on p.categoria_id = pre.categoria_id
       where pre.id = la_presentacion and pre.activo and p.id = el_producto
    ) then
      raise exception 'Esa presentacion no es de la categoria del producto' using errcode = 'PM106';
    end if;
    insert into public.formas_apagadas (local_id, producto_id, presentacion_id)
    values (el_local, el_producto, la_presentacion)
    on conflict on constraint formas_apagadas_unicas do update set activo = true
     where not public.formas_apagadas.activo;
    perform public.menu_poner_precio(el_local, la_presentacion, el_producto, null);
  end loop;
  update public.formas_apagadas set activo = false
   where producto_id = el_producto and activo and not (presentacion_id = any (ids));
  if not exists (
    select 1 from public.presentaciones pre
      join public.productos p on p.categoria_id = pre.categoria_id
     where p.id = el_producto and pre.activo and not (pre.id = any (ids))
  ) then
    raise exception 'El producto tiene que venderse en alguna forma' using errcode = 'PM107';
  end if;
end
$$;

create or replace function public.menu_guardar_producto(datos jsonb, confirmar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.menu_exigir_admin();
  el_producto uuid := public.menu_escribir_producto(el_local, datos);
  pide_visible boolean := coalesce((datos ->> 'visible')::boolean, false);
  ocultados jsonb := '[]'::jsonb;
begin
  perform public.menu_escribir_precios_del_producto(el_local, el_producto, datos -> 'precios');
  -- Un llamado sin la lista no cambia las formas.
  if datos ? 'apagadas' then
    perform public.menu_escribir_formas_apagadas(el_local, el_producto, datos -> 'apagadas');
  end if;
  if pide_visible and not public.tiene_precio(el_producto) then
    if not confirmar then
      raise exception 'El producto queda sin precio'
        using errcode = 'PM101', detail = jsonb_build_array(datos ->> 'nombre')::text;
    end if;
    ocultados := jsonb_build_array(datos ->> 'nombre');
  end if;
  update public.productos set visible = pide_visible and public.tiene_precio(el_producto)
   where id = el_producto;
  return jsonb_build_object('id', el_producto, 'ocultados', ocultados);
end
$$;

revoke all on function public.menu_escribir_formas_apagadas(uuid, uuid, jsonb) from public, anon, authenticated;
-- Piezas internas: solo las llaman funciones de la base.
revoke all on function public.forma_apagada(uuid, uuid) from public, anon, authenticated;

create or replace function public.catalogo_para_vender()
returns table (
  categoria_id uuid, categoria text, producto_id uuid, producto text, presentacion_id uuid,
  presentacion text, precio_centavos bigint, unidades integer, gramos integer, compartido boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para vender' using errcode = '42501';
  end if;
  return query
  select c.id, c.nombre, p.id, p.nombre, pre.id, pre.nombre,
         coalesce(propio.monto_centavos, comun.monto_centavos), pre.unidades, pre.gramos,
         propio.monto_centavos is null
    from public.categorias c
    join public.productos p on p.categoria_id = c.id and p.activo
    join public.presentaciones pre on pre.categoria_id = c.id and pre.activo
    left join public.precios propio
      on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
    left join public.precios comun
      on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
   where c.local_id = public.local_del_usuario() and c.activo
     and coalesce(propio.monto_centavos, comun.monto_centavos) is not null
     and not public.forma_apagada(p.id, pre.id)
   order by c.orden, c.id, p.orden, p.id, pre.orden, pre.id;
end
$$;

-- Una forma apagada no se puede vender: el renglon no sale y la venta no se guarda.
create or replace function public.ventas_renglones_del_mostrador(el_local uuid, datos jsonb)
returns table (
  orden bigint, producto_id uuid, presentacion_id uuid, categoria_id uuid, descripcion text,
  cantidad numeric, precio_centavos bigint, mandado_centavos bigint, unidades integer,
  gramos integer, compartido boolean, solo_centavos bigint, surtida boolean,
  precio_cambiado boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select x.orden, x.producto_id, x.presentacion_id, x.categoria_id, x.descripcion, x.cantidad,
         coalesce(x.especial, x.del_menu),
         case when x.especial is null then x.mandado else x.especial end,
         x.unidades, x.gramos, x.compartido and x.especial is null,
         case when x.gramos_forma is null then (x.cantidad * coalesce(x.especial, x.del_menu))::bigint
              else round(coalesce(x.especial, x.del_menu) * x.gramos::numeric / x.gramos_forma)::bigint end,
         false, x.especial is not null
    from (
      select r.orden, p.id producto_id, pre.id presentacion_id, p.categoria_id,
             p.nombre || ' · ' || pre.nombre
               || case when pre.gramos is null then '' else ' (' || (r.dato ->> 'gramos') || ' g)' end descripcion,
             case when pre.gramos is null then (r.dato ->> 'cantidad')::numeric
                  else (r.dato ->> 'gramos')::numeric / pre.gramos end cantidad,
             coalesce(propio.monto_centavos, comun.monto_centavos) del_menu,
             (r.dato ->> 'precio_centavos')::bigint mandado,
             (r.dato ->> 'precio_especial')::bigint especial,
             pre.unidades, pre.gramos gramos_forma,
             case when pre.gramos is null then null else (r.dato ->> 'gramos')::integer end gramos,
             propio.monto_centavos is null compartido
        from jsonb_array_elements(datos -> 'renglones') with ordinality as r (dato, orden)
        join public.productos p
          on p.id = (r.dato ->> 'producto_id')::uuid and p.local_id = el_local and p.activo
        join public.categorias c on c.id = p.categoria_id and c.activo
        join public.presentaciones pre
          on pre.id = (r.dato ->> 'presentacion_id')::uuid and pre.categoria_id = p.categoria_id and pre.activo
        left join public.precios propio
          on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
        left join public.precios comun
          on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
       where not coalesce((r.dato ->> 'surtida')::boolean, false)
         and coalesce(propio.monto_centavos, comun.monto_centavos) is not null
         and not public.forma_apagada(p.id, pre.id)
    ) x
  union all
  select r.orden, null, pre.id, c.id, c.nombre || ' surtidas · ' || pre.nombre,
         (r.dato ->> 'cantidad')::numeric, comun.monto_centavos, (r.dato ->> 'precio_centavos')::bigint,
         pre.unidades, null, true, ((r.dato ->> 'cantidad')::numeric * comun.monto_centavos)::bigint, true, false
    from jsonb_array_elements(datos -> 'renglones') with ordinality as r (dato, orden)
    join public.presentaciones pre
      on pre.id = (r.dato ->> 'presentacion_id')::uuid and pre.activo and pre.unidades is not null
         and pre.gramos is null
    join public.categorias c on c.id = pre.categoria_id and c.activo and c.local_id = el_local
    join public.precios comun
      on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
   where coalesce((r.dato ->> 'surtida')::boolean, false)
$$;

create or replace function public.costos_de_productos_del_local(el_local uuid)
returns table (producto_id uuid, presentacion_id uuid, costo_centavos bigint, estado text)
language sql
stable
security definer
set search_path = ''
as $$
  with insumo_costo as (
    select c.insumo_id, c.costo_por_unidad from public.costo_de_insumos() c
  ), receta_costo as (
    select r.id, r.producto_id, r.presentacion_id,
           sum(rr.cantidad * ic.costo_por_unidad) * (1 + r.desperdicio_porcentaje / 100) / r.rinde
             as costo,
           bool_or(ic.costo_por_unidad is null) as falta
      from public.recetas r
      join public.renglones_de_receta rr on rr.receta_id = r.id and rr.activo
      left join insumo_costo ic on ic.insumo_id = rr.insumo_id
     where r.local_id = el_local and r.activo
     group by r.id
  ), con_unidades as (
    -- En estas categorias la receta del producto rinde en unidades, no en gramos.
    select distinct pr.categoria_id
      from public.presentaciones pr
     where pr.local_id = el_local and pr.activo and pr.unidades is not null
  )
  select p.id, pr.id,
         case when calculo.estado = 'ok' then round(calculo.valor)::bigint end,
         calculo.estado
    from public.productos p
    join public.presentaciones pr on pr.categoria_id = p.categoria_id and pr.activo
    left join receta_costo propia on propia.producto_id = p.id and propia.presentacion_id = pr.id
    left join receta_costo base on base.producto_id = p.id and base.presentacion_id is null
    left join public.costos_de_presentacion cp on cp.presentacion_id = pr.id
    cross join lateral (
      select case
               when pr.unidades is not null then pr.unidades
               when pr.gramos is not null and not exists (
                      select 1 from con_unidades cu where cu.categoria_id = pr.categoria_id)
                 then pr.gramos
             end as medida
    ) forma
    cross join lateral (
      select case
               when propia.id is not null then
                 case when propia.falta then 'insumo_sin_precio' else 'ok' end
               when base.id is null then 'sin_receta'
               when forma.medida is null then 'sin_unidades'
               when base.falta then 'insumo_sin_precio'
               else 'ok'
             end as estado,
             case
               when propia.id is not null then propia.costo + coalesce(cp.agregado_centavos, 0)
               else base.costo * forma.medida + coalesce(cp.agregado_centavos, 0)
             end as valor
    ) calculo
   where p.local_id = el_local and p.activo and not public.forma_apagada(p.id, pr.id);
$$;

-- La carta no llama funciones (corre con los permisos de su duenio): el filtro va escrito.
create or replace view public.menu_publico
with (security_invoker = false)
as
select c.id as categoria_id,
       c.nombre as categoria,
       c.subtitulo,
       c.foto,
       c.icono,
       c.orden as orden_categoria,
       comun.lista as compartidos,
       p.id as producto_id,
       p.nombre,
       p.descripcion,
       p.etiqueta,
       p.orden,
       vigentes.lista as precios
  from public.categorias c
  join public.productos p on p.categoria_id = c.id and p.visible and p.activo
  cross join lateral (
    select coalesce(
             jsonb_agg(jsonb_build_object('presentacion', pre.nombre, 'monto_centavos', pr.monto_centavos)
                       order by pre.orden, pre.id),
             '[]'::jsonb) as lista
      from public.presentaciones pre
      join public.precios pr on pr.presentacion_id = pre.id and pr.producto_id is null and pr.activo
     where pre.categoria_id = c.id and pre.activo
  ) comun
  cross join lateral (
    select jsonb_agg(jsonb_build_object(
             'presentacion', pre.nombre,
             'monto_centavos', coalesce(propio.monto_centavos, compartido.monto_centavos),
             'compartido', propio.monto_centavos is null)
           order by pre.orden, pre.id) as lista,
           count(coalesce(propio.monto_centavos, compartido.monto_centavos)) as con_precio
      from public.presentaciones pre
      left join public.precios propio
        on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
      left join public.precios compartido
        on compartido.presentacion_id = pre.id and compartido.producto_id is null and compartido.activo
     where pre.categoria_id = c.id and pre.activo
       and not exists (
         select 1 from public.formas_apagadas fa
          where fa.producto_id = p.id and fa.presentacion_id = pre.id and fa.activo)
  ) vigentes
 where c.visible and c.activo and vigentes.con_precio > 0
   -- El local principal. Con un segundo local se suma el filtro por dominio.
   and c.local_id = (select l.id from public.locales l order by l.fecha_creacion, l.id limit 1);

revoke all on table public.menu_publico from anon, authenticated;
grant select on table public.menu_publico to anon, authenticated;

-- Las formas sin precio de un producto que se vende en otra quedan apagadas.
insert into public.formas_apagadas (local_id, producto_id, presentacion_id)
select p.local_id, p.id, pre.id
  from public.productos p
  join public.presentaciones pre on pre.categoria_id = p.categoria_id and pre.activo
 where p.activo
   and not exists (select 1 from public.precios x
                    where x.presentacion_id = pre.id and x.activo
                      and (x.producto_id = p.id or x.producto_id is null))
   and public.tiene_precio(p.id)
on conflict on constraint formas_apagadas_unicas do nothing;
