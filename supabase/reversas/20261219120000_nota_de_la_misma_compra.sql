-- Vuelve atras 20261219120000_nota_de_la_misma_compra (pedido 233): la nota de credito de una compra
-- vuelve a poder pagar esa misma compra, y deja de seguir a su compra al editarla ya pagada o al
-- anularla. No cambia datos: lo anulado o pagado mientras tanto queda como esta.

drop trigger if exists controlar_nota_usada on public.gastos;
drop function if exists public.controlar_nota_usada();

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
  -- La nota de credito de una version anterior de la compra se vuelve a calcular (pedido 220).
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select c.id from public.compras c where c.gasto_id = g.id);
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

create or replace function public.usar_saldo_a_favor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  saldo bigint;
begin
  if new.credito_usado_centavos = 0 then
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
  return new;
end
$$;

-- Al final: hasta aca la usaban el pago de una deuda y el saldo usado al pagar.
drop function if exists public.saldos_para_pagar(uuid);
