-- La nota de credito de una compra no paga esa misma compra (Santiago, 2026-12-19, pedido 233):
-- queda a favor para las otras de ese proveedor. Y sigue a su compra: se vuelve a calcular si se
-- edita ya pagada, se anula con ella y no se saca si ya pago otra cosa. No cambia datos cargados.

-- Cuanto del saldo a favor se puede usar en cada cosa por pagar, y cuanto no por ser la nota de esa
-- misma compra. Lo que falta de un pago en parte es de la compra de la primera de su cadena
-- (original_id). Lo ya usado en otras compras se toma primero de la nota de esta.
create or replace function public.saldos_para_pagar(el_por_pagar uuid default null)
returns table (por_pagar_id uuid, usable_centavos bigint, de_su_nota_centavos bigint)
language sql
stable
set search_path = ''
as $$
  with movimientos as (
    select g.proveedor_id, g.local_id,
           case when g.es_nota_de_credito then -g.monto_centavos else 0 end as nota,
           g.credito_usado_centavos as usado,
           coalesce(c.por_pagar_id, q.original_id, q.id) as origen
      from public.gastos g
      left join public.compras c on c.id = g.nota_de_la_compra
      left join public.gastos_por_pagar q on q.id = g.por_pagar_id
     where g.proveedor_id is not null and not g.anulado
       and (g.es_nota_de_credito or g.credito_usado_centavos > 0)
  ), saldos as (
    select p.id, sum(m.nota - m.usado) as saldo,
           coalesce(sum(m.nota) filter
             (where m.origen is distinct from coalesce(p.original_id, p.id)), 0)
           - coalesce(sum(m.usado) filter
               (where m.origen = coalesce(p.original_id, p.id)), 0) as de_las_otras
      from public.gastos_por_pagar p
      join movimientos m on m.proveedor_id = p.proveedor_id and m.local_id = p.local_id
     where not p.anulado and (el_por_pagar is null or p.id = el_por_pagar)
       and not exists (select 1 from public.gastos g where g.por_pagar_id = p.id and not g.anulado)
     group by p.id
  )
  select s.id, greatest(0, least(s.saldo, s.de_las_otras))::bigint,
         (s.saldo - greatest(0, least(s.saldo, s.de_las_otras)))::bigint
    from saldos s
   where s.saldo > 0
$$;

revoke all on function public.saldos_para_pagar(uuid) from public, anon;
grant execute on function public.saldos_para_pagar(uuid) to authenticated;

-- Lo usado al pagar sale del saldo de ese proveedor, sin la nota de la misma compra, y no pasa del
-- monto del pago.
create or replace function public.usar_saldo_a_favor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  saldo bigint;
begin
  -- Si ya esta pagado es un toque repetido: lo rechaza el indice unico, no la falta de saldo.
  if new.credito_usado_centavos = 0
     or exists (select 1 from public.gastos g
                 where g.por_pagar_id = new.por_pagar_id and not g.anulado) then
    return new;
  end if;
  if new.proveedor_id is null or new.es_nota_de_credito
     or new.credito_usado_centavos > new.monto_centavos then
    raise exception 'Ese saldo a favor no se puede usar aca' using errcode = 'PG220';
  end if;
  select coalesce(sum(case when g.es_nota_de_credito then -g.monto_centavos else 0 end)
                  - sum(g.credito_usado_centavos), 0)
    into saldo
    from public.gastos g
   where g.proveedor_id = new.proveedor_id and g.local_id = new.local_id and not g.anulado;
  if new.credito_usado_centavos > saldo then
    raise exception 'No alcanza el saldo a favor' using errcode = 'PG221';
  end if;
  if new.por_pagar_id is not null and new.credito_usado_centavos > coalesce(
       (select s.usable_centavos from public.saldos_para_pagar(new.por_pagar_id) s), 0) then
    raise exception 'La nota de credito de una compra no paga esa misma compra'
      using errcode = 'PG223';
  end if;
  return new;
end
$$;

-- Al pagar varias juntas, el saldo va a las que lo pueden usar. Si no entra entero no se paga nada.
create or replace function public.proveedores_pagar_deuda(datos jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  falta bigint := (datos ->> 'monto_centavos')::bigint;
  pedido bigint := coalesce((datos ->> 'credito_centavos')::bigint, 0);
  credito bigint := pedido;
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
  if credito > coalesce((select s.saldo_centavos from public.saldos_a_favor() s
                          where s.proveedor_id = (datos ->> 'proveedor_id')::uuid), 0) then
    raise exception 'No alcanza el saldo a favor' using errcode = 'PG221';
  end if;
  perform set_config('manteca.pagando_deuda', 'si', true);
  foreach p in array elegidas loop
    exit when falta = 0;
    monto := least(falta, p.monto_centavos);
    usado := least(credito, monto, coalesce(
      (select s.usable_centavos from public.saldos_para_pagar(p.id) s), 0));
    perform public.proveedores_pagar_una(p, monto, usado, datos,
                                         case when pagos = 0 then la_clave else gen_random_uuid() end);
    falta := falta - monto;
    credito := credito - usado;
    pagos := pagos + 1;
  end loop;
  perform set_config('manteca.pagando_deuda', '', true);
  if credito > 0 then
    raise exception 'La nota de credito de una compra no paga esa misma compra'
      using errcode = 'PG223', detail = (pedido - credito)::text;
  end if;
  return pagos;
end
$$;

-- La nota de una version anterior se vuelve a calcular tambien si la compra se pago despues de
-- cargarla: ahi la une lo por pagar, no su gasto, y la nota vieja quedaba sumada a la nueva.
create or replace function public.compras_resolver_diferencia(g public.gastos, la_compra uuid,
                                                              el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  como text := nullif(diferencia ->> 'como', '');
  saldo bigint;
begin
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select c.id from public.compras c
                                  where c.gasto_id = g.id or c.por_pagar_id = g.por_pagar_id);
  -- Lo que quedo aparte y no se pago se vuelve a calcular.
  update public.gastos_por_pagar p set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where p.diferencia_de = g.id and not p.anulado
     and not exists (select 1 from public.gastos pa where pa.por_pagar_id = p.id and not pa.anulado);
  select g.monto_centavos + coalesce(sum(p.monto_centavos), 0) - el_valor into saldo
    from public.gastos_por_pagar p
   where p.diferencia_de = g.id and not p.anulado;
  if saldo = 0 then
    return;
  elsif saldo > 0 and como in ('a_favor', 'perdida') then
    update public.compras set diferencia = como where id = la_compra;
  elsif saldo > 0 and como = 'nota_de_credito' then
    update public.compras set diferencia = como where id = la_compra;
    perform public.notas_de_credito_anotar(g.local_id, g.proveedor_id,
      (now() at time zone 'America/Argentina/Buenos_Aires')::date, saldo, null, la_compra);
  elsif (saldo > 0 and como = 'devuelta') or (saldo < 0 and como = 'pagada') then
    perform public.compras_corregir_lo_pagado(g, g.monto_centavos - saldo);
  elsif saldo < 0 and como = 'por_pagar' then
    perform public.compras_dejar_por_pagar(g, la_compra, -saldo, diferencia ->> 'vencimiento');
  else
    raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
  end if;
end;
$$;

-- Anular la compra anula tambien su nota de credito, de cualquiera de sus versiones.
create or replace function public.compras_anular_lo_suyo(c public.compras, el_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente uuid;
begin
  update public.gastos n set anulado = true, motivo_anulacion = el_motivo
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select x.id from public.compras x
                                  where x.gasto_id = c.gasto_id or x.por_pagar_id = c.por_pagar_id);
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where id = c.gasto_id and not anulado
  returning por_pagar_id into pendiente;
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where por_pagar_id = c.por_pagar_id and not anulado;
  update public.gastos_por_pagar set anulado = true, motivo_anulacion = el_motivo
   where id in (c.por_pagar_id, pendiente) and not anulado;
end;
$$;

-- Una nota que ya pago otra cosa no se saca ni se achica. Se mira al terminar de guardar, porque al
-- corregir lo que vino la nota anterior se anula y se hace otra.
create or replace function public.controlar_nota_usada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select sum(case when g.es_nota_de_credito then -g.monto_centavos else 0 end)
             - sum(g.credito_usado_centavos)
        from public.gastos g
       where g.proveedor_id = new.proveedor_id and g.local_id = new.local_id
         and not g.anulado) < 0 then
    raise exception 'Esa nota de credito ya se uso en otro pago' using errcode = 'PG224';
  end if;
  return null;
end
$$;

revoke all on function public.controlar_nota_usada() from public, anon, authenticated;
drop trigger if exists controlar_nota_usada on public.gastos;
create constraint trigger controlar_nota_usada after update on public.gastos
  deferrable initially deferred
  for each row when (new.es_nota_de_credito and new.anulado and not old.anulado)
  execute function public.controlar_nota_usada();
