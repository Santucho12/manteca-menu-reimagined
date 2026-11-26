-- La compra de mercaderia es un gasto de Mercaderia con su detalle (pedido 118, Santiago,
-- 2026-11-25): todo gasto de Mercaderia suma lo que vino, al cargarlo o despues; el detalle se
-- saca sin perder el gasto, y se anula todo junto. La Mercaderia se reconoce por una marca y no
-- por su nombre, que el admin puede cambiar.

-- La marca: una por local, la Mercaderia de arranque. Nadie la escribe desde la app.
alter table public.categorias_de_gasto
  add column if not exists es_mercaderia boolean not null default false;
update public.categorias_de_gasto set es_mercaderia = true
 where nombre = 'Mercadería' and not de_sistema and not es_mercaderia;
create unique index if not exists categorias_de_gasto_una_mercaderia
  on public.categorias_de_gasto (local_id) where es_mercaderia;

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
  if old.es_mercaderia and not new.activo then
    raise exception 'La Mercaderia no se desactiva: es la de las compras' using errcode = 'PG213';
  end if;
  return new;
end
$$;

-- La categoria de la mercaderia del local, por su marca.
create or replace function public.compras_mercaderia(el_local uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.categorias_de_gasto c where c.local_id = el_local and c.es_mercaderia;
$$;
revoke all on function public.compras_mercaderia(uuid) from public, anon, authenticated;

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
  mercaderia := public.compras_mercaderia(c.local_id);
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

-- Lo que vino, sobre un gasto que ya existe: cualquiera de Mercaderia sin detalle y sin anular
-- (cargado a mano, de la caja o el pago de algo por pagar), o uno viejo "Sin clasificar". El
-- monto no cambia: lo que no suman los renglones va a otros cargos.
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
  la_compra := public.compras_ya_cargada(el_local, datos);
  if la_compra is not null then
    return la_compra;
  end if;
  select ga.* into g from public.gastos ga
   where ga.id = (datos ->> 'gasto_id')::uuid and ga.local_id = el_local
     and not ga.anulado and ga.compra_id is null
     and ga.categoria_id in (public.compras_mercaderia(el_local),
                             public.compras_categoria(el_local, 'Sin clasificar'))
     and not exists (select 1 from public.gastos_por_pagar p
                      where p.id = ga.por_pagar_id and p.compra_id is not null);
  if not found then
    raise exception 'Ese gasto no se puede detallar' using errcode = 'PU312';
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
  update public.gastos set categoria_id = public.compras_mercaderia(el_local),
         proveedor_id = el_proveedor, compra_id = la_compra
   where id = g.id;
  return la_compra;
end;
$$;

-- Anula el gasto de la compra y lo por pagar, con su pago si ya se pago. Si el gasto era el pago
-- de algo por pagar, eso tambien. Interna: la llama compras_anular.
create or replace function public.compras_anular_lo_suyo(c public.compras, el_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente uuid;
begin
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where id = c.gasto_id and not anulado
  returning por_pagar_id into pendiente;
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where por_pagar_id = c.por_pagar_id and not anulado;
  update public.gastos_por_pagar set anulado = true, motivo_anulacion = el_motivo
   where id in (c.por_pagar_id, pendiente) and not anulado;
end;
$$;
revoke all on function public.compras_anular_lo_suyo(public.compras, text)
  from public, anon, authenticated;

-- Anular una compra: solo el detalle (el gasto o lo por pagar quedan, como Mercaderia sin
-- detalle) o todo. Un gasto de la caja no se anula aca, se anula desde la caja (PC306), y ya no
-- vuelve a "Sin clasificar".
drop function if exists public.compras_anular(uuid, text);
create or replace function public.compras_anular(la_compra uuid, motivo text,
                                                 solo_el_detalle boolean default false)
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
  if not solo_el_detalle and exists (select 1 from public.gastos g where g.id = c.gasto_id
                                       and (g.cierre_id is not null or g.anotado_en_el_turno)) then
    raise exception 'Un gasto de caja se anula desde la caja' using errcode = 'PC306';
  end if;
  perform set_config('manteca.desde_compras', 'si', true);
  if solo_el_detalle then
    update public.gastos set compra_id = null where id = c.gasto_id;
    update public.gastos_por_pagar set compra_id = null where id = c.por_pagar_id;
  else
    perform public.compras_anular_lo_suyo(c, 'Se anulo la compra: ' || el_motivo);
  end if;
  perform set_config('manteca.desde_compras', '', true);
  update public.compras set anulado = true, motivo_anulacion = el_motivo,
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
end;
$$;
revoke all on function public.compras_anular(uuid, text, boolean) from public, anon;
grant execute on function public.compras_anular(uuid, text, boolean) to authenticated;
