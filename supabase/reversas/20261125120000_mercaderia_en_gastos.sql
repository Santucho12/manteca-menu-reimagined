-- Reversa del pedido 118: vuelven las funciones de compras de antes y se va la marca de la
-- Mercaderia. Lo que se haya detallado o sacado con este pedido queda como quedo: un gasto al que
-- se le saco el detalle sigue en Mercaderia y no vuelve a "Sin clasificar".

drop function if exists public.compras_anular(uuid, text, boolean);
drop function if exists public.compras_anular_lo_suyo(public.compras, text);

create or replace function public.compras_anular(la_compra uuid, motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
  el_motivo text := nullif(trim(motivo), '');
begin
  perform public.compras_exigir_admin();
  select * into c from public.compras
   where id = la_compra and local_id = public.local_del_usuario() and not anulado;
  if not found then
    raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
  end if;
  if el_motivo is null then
    raise exception 'Escribi el motivo de la anulacion' using errcode = 'PU309';
  end if;
  perform set_config('manteca.desde_compras', 'si', true);
  if c.gasto_id is not null and exists (select 1 from public.gastos g
                                         where g.id = c.gasto_id and g.cierre_id is not null) then
    update public.gastos set categoria_id = public.compras_categoria(c.local_id, 'Sin clasificar'),
           proveedor_id = null, compra_id = null
     where id = c.gasto_id;
  elsif c.gasto_id is not null then
    update public.gastos set anulado = true, motivo_anulacion = 'Se anulo la compra: ' || el_motivo
     where id = c.gasto_id and not anulado;
  end if;
  if c.por_pagar_id is not null then
    update public.gastos_por_pagar set anulado = true,
           motivo_anulacion = 'Se anulo la compra: ' || el_motivo
     where id = c.por_pagar_id and not anulado;
  end if;
  perform set_config('manteca.desde_compras', '', true);
  update public.compras set anulado = true, motivo_anulacion = el_motivo,
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
end;
$$;
revoke all on function public.compras_anular(uuid, text) from public, anon;
grant execute on function public.compras_anular(uuid, text) to authenticated;

create or replace function public.compras_desde_gasto(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_proveedor uuid := (datos ->> 'proveedor_id')::uuid;
  g public.gastos;
  la_compra uuid;
  suma bigint;
begin
  perform public.compras_exigir_admin();
  select * into g from public.gastos
   where id = (datos ->> 'gasto_id')::uuid and local_id = el_local and cierre_id is not null
     and not anulado and compra_id is null
     and categoria_id = public.compras_categoria(el_local, 'Sin clasificar');
  if not found then
    raise exception 'Ese gasto ya no esta para clasificar' using errcode = 'PU312';
  end if;
  perform public.compras_controlar(el_local, el_proveedor, datos -> 'renglones');
  insert into public.compras (local_id, proveedor_id, estado, fecha, factura, gasto_id, clave)
  values (el_local, el_proveedor, 'recibida', g.fecha, nullif(trim(datos ->> 'factura'), ''), g.id,
          nullif(datos ->> 'clave', '')::uuid)
  returning id into la_compra;
  perform public.compras_cargar_renglones(el_local, la_compra, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) into suma
    from public.renglones_de_compra r where r.compra_id = la_compra;
  if suma > g.monto_centavos then
    raise exception 'Los renglones pasan el monto del gasto' using errcode = 'PU307';
  end if;
  update public.compras set otros_cargos_centavos = g.monto_centavos - suma,
         total_centavos = g.monto_centavos
   where id = la_compra;
  update public.gastos set categoria_id = public.compras_categoria(el_local, 'Mercadería'),
         proveedor_id = el_proveedor, compra_id = la_compra
   where id = g.id;
  return la_compra;
end;
$$;

create or replace function public.compras_generar_pago(la_compra uuid, pago jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
  mercaderia uuid;
  descripcion text;
  nuevo uuid;
begin
  select * into c from public.compras where id = la_compra;
  mercaderia := public.compras_categoria(c.local_id, 'Mercadería');
  descripcion := 'Compra' || coalesce(' ' || c.factura, '');
  if pago ->> 'tipo' = 'por_pagar' then
    insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                         descripcion, proveedor_id, comprobante, compra_id)
    values (c.local_id, (pago ->> 'vencimiento')::date, mercaderia, c.total_centavos, descripcion,
            c.proveedor_id, c.factura, c.id)
    returning id into nuevo;
    update public.compras set por_pagar_id = nuevo where id = c.id;
  elsif pago ->> 'tipo' = 'pagada' then
    insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion,
                               proveedor_id, medio_de_pago, comprobante, compra_id)
    values (c.local_id, (pago ->> 'fecha')::date, mercaderia, c.total_centavos, descripcion,
            c.proveedor_id, (pago ->> 'medio')::public.medio_de_pago, c.factura, c.id)
    returning id into nuevo;
    update public.compras set gasto_id = nuevo where id = c.id;
  else
    raise exception 'Elegi si se pago o queda por pagar' using errcode = 'PU311';
  end if;
end;
$$;

drop function if exists public.compras_mercaderia(uuid);

create or replace function public.reglas_de_categorias_de_gasto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.de_sistema and (new.nombre is distinct from old.nombre or new.activo is distinct from old.activo) then
    raise exception 'Sin clasificar no se cambia' using errcode = 'PG206';
  end if;
  return new;
end
$$;

drop index if exists public.categorias_de_gasto_una_mercaderia;
alter table public.categorias_de_gasto drop column if exists es_mercaderia;
