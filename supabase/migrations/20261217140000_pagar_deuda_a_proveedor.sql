-- Pagar la deuda a un proveedor (Santiago, 2026-12-17, pedido 227): varias cosas por pagar juntas o
-- un monto. Se reparte de lo mas viejo a lo mas nuevo; lo que no alcanza se paga en parte y lo que
-- falta queda por pagar aparte, con queda_de_pago (el pago parcial) y original_id (la primera de la
-- cadena, para decir «de $Y»). Sigue valiendo un pago por cada cosa por pagar.

alter table public.gastos_por_pagar
  -- Sin referencia a gastos: una segunda relacion entre las dos tablas rompe las lecturas que las
  -- unen (pagos:gastos).
  add column if not exists queda_de_pago uuid,
  add column if not exists original_id uuid references public.gastos_por_pagar (id);
create index if not exists gastos_por_pagar_queda_de_pago
  on public.gastos_por_pagar (queda_de_pago) where queda_de_pago is not null;

-- El monto de una compra sale de lo que vino, salvo al pagar la deuda en parte.
create or replace function public.datos_del_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente public.gastos_por_pagar;
begin
  select * into pendiente from public.gastos_por_pagar p
   where p.id = new.por_pagar_id and p.local_id = new.local_id and not p.anulado;
  if not found then
    raise exception 'Eso ya no esta por pagar' using errcode = 'PG209';
  end if;
  new.categoria_id := pendiente.categoria_id;
  new.proveedor_id := pendiente.proveedor_id;
  new.descripcion := pendiente.descripcion;
  new.comprobante := case when new.comprobante is null then pendiente.comprobante
                          else nullif(trim(new.comprobante), '') end;
  new.recurrente_id := pendiente.recurrente_id;
  new.vencimiento := null;
  new.cierre_id := null;
  if pendiente.compra_id is not null
     and coalesce(current_setting('manteca.pagando_deuda', true), '') <> 'si' then
    new.monto_centavos := pendiente.monto_centavos;
  end if;
  return new;
end
$$;

-- Un pago: si no cubre todo, deja lo que falta por pagar.
create or replace function public.proveedores_pagar_una(p public.gastos_por_pagar, monto bigint,
                                                        credito bigint, datos jsonb, la_clave uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pago uuid;
begin
  insert into public.gastos (local_id, por_pagar_id, categoria_id, fecha, monto_centavos,
                             medio_de_pago, comprobante, credito_usado_centavos, clave)
  values (p.local_id, p.id, p.categoria_id, (datos ->> 'fecha')::date, monto,
          (datos ->> 'medio_de_pago')::public.medio_de_pago, datos ->> 'comprobante', credito, la_clave)
  returning id into pago;
  if monto < p.monto_centavos then
    insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                         descripcion, proveedor_id, comprobante, medio_de_pago,
                                         diferencia_de, queda_de_pago, original_id)
    values (p.local_id, p.vencimiento, p.categoria_id, p.monto_centavos - monto, p.descripcion,
            p.proveedor_id, p.comprobante, p.medio_de_pago,
            case when p.compra_id is not null or p.diferencia_de is not null then pago end,
            pago, coalesce(p.original_id, p.id));
  end if;
end
$$;

create or replace function public.proveedores_pagar_deuda(datos jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  falta bigint := (datos ->> 'monto_centavos')::bigint;
  credito bigint := coalesce((datos ->> 'credito_centavos')::bigint, 0);
  la_clave uuid := (datos ->> 'clave')::uuid;
  elegidas public.gastos_por_pagar[];
  p public.gastos_por_pagar;
  monto bigint;
  usado bigint;
  pagos integer := 0;
begin
  perform public.compras_exigir_admin();
  if exists (select 1 from public.gastos g where g.local_id = el_local and g.clave = la_clave) then
    return 0;
  end if;
  select array_agg(x order by x.vencimiento, x.id) into elegidas
    from public.gastos_por_pagar x
   where x.id in (select (jsonb_array_elements_text(datos -> 'ids'))::uuid)
     and x.local_id = el_local and not x.anulado
     and x.proveedor_id = (datos ->> 'proveedor_id')::uuid
     and not exists (select 1 from public.gastos g where g.por_pagar_id = x.id and not g.anulado);
  if coalesce(array_length(elegidas, 1), 0) <> jsonb_array_length(datos -> 'ids') then
    raise exception 'Algo de lo elegido ya no esta por pagar' using errcode = 'PG231';
  end if;
  if falta is null or falta <= 0 or credito < 0 or credito > falta then
    raise exception 'El monto no es valido' using errcode = 'PG233';
  end if;
  if falta > (select sum(e.monto_centavos) from unnest(elegidas) e) then
    raise exception 'Se paga de mas' using errcode = 'PG230',
      detail = (select sum(e.monto_centavos) from unnest(elegidas) e)::text;
  end if;
  perform set_config('manteca.pagando_deuda', 'si', true);
  foreach p in array elegidas loop
    exit when falta = 0;
    monto := least(falta, p.monto_centavos);
    usado := least(credito, monto);
    perform public.proveedores_pagar_una(p, monto, usado, datos,
                                         case when pagos = 0 then la_clave else gen_random_uuid() end);
    falta := falta - monto;
    credito := credito - usado;
    pagos := pagos + 1;
  end loop;
  perform set_config('manteca.pagando_deuda', '', true);
  return pagos;
end
$$;

revoke all on function public.proveedores_pagar_una(public.gastos_por_pagar, bigint, bigint, jsonb,
                                                    uuid) from public, anon, authenticated;
revoke all on function public.proveedores_pagar_deuda(jsonb) from public, anon;
grant execute on function public.proveedores_pagar_deuda(jsonb) to authenticated;

-- Anular un pago parcial anula lo que quedo de el, y lo por pagar vuelve entero. Si eso ya se pago,
-- primero se anula ese pago.
create or replace function public.anular_lo_que_quedo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.gastos_por_pagar r join public.gastos g on g.por_pagar_id = r.id
              where r.queda_de_pago = new.id and not r.anulado and not g.anulado) then
    raise exception 'Primero anula el pago de lo que quedaba' using errcode = 'PG232';
  end if;
  update public.gastos_por_pagar r set anulado = true, motivo_anulacion = 'Se anuló el pago'
   where r.queda_de_pago = new.id and not r.anulado;
  return new;
end
$$;

revoke all on function public.anular_lo_que_quedo() from public, anon, authenticated;
drop trigger if exists anular_lo_que_quedo on public.gastos;
create trigger anular_lo_que_quedo before update on public.gastos
  for each row when (new.anulado and not old.anulado)
  execute function public.anular_lo_que_quedo();

-- Lo que falta de algo pagado en parte dice de cuanto era: «Faltan $X de $Y».
drop function if exists public.pagos_pendientes();
create function public.pagos_pendientes()
returns table (
  id uuid, vencimiento date, descripcion text, monto_centavos bigint,
  medio_de_pago public.medio_de_pago, recurrente_id uuid, categoria text, proveedor text,
  frecuencia public.frecuencia_de_gasto, compra_id uuid, comprobante text, proveedor_id uuid,
  original_centavos bigint
)
language sql
stable
set search_path = ''
as $$
  select p.id, p.vencimiento, p.descripcion, p.monto_centavos, p.medio_de_pago, p.recurrente_id,
         c.nombre, pr.nombre, r.frecuencia, p.compra_id, p.comprobante, p.proveedor_id,
         o.monto_centavos
    from public.gastos_por_pagar p
    join public.categorias_de_gasto c on c.id = p.categoria_id
    left join public.proveedores pr on pr.id = p.proveedor_id
    left join public.gastos_recurrentes r on r.id = p.recurrente_id
    left join public.gastos_por_pagar o on o.id = p.original_id
   where not p.anulado
     and not exists (select 1 from public.gastos g where g.por_pagar_id = p.id and not g.anulado)
   order by p.vencimiento, p.id
$$;

revoke all on function public.pagos_pendientes() from public, anon;
grant execute on function public.pagos_pendientes() to authenticated;
