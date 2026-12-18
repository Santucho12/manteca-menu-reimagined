-- Nota de credito en una compra por pagar (Santiago, 2026-12-18, pedido 229): si vino menos de lo
-- que dice la factura, lo que se debe queda como estaba y la diferencia es una nota de credito, a
-- favor del proveedor. Si vino mas, lo que se debe sube a lo que vino, como antes.

create or replace function public.compras_ajustar_por_pagar(c public.compras, la_nueva uuid,
                                                            el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.gastos_por_pagar;
  saldo bigint;
begin
  select * into p from public.gastos_por_pagar where id = c.por_pagar_id;
  -- La nota de una version anterior de la compra se vuelve a calcular.
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select x.id from public.compras x where x.por_pagar_id = p.id);
  saldo := p.monto_centavos - el_valor;
  if saldo < 0 then
    update public.gastos_por_pagar set monto_centavos = el_valor where id = p.id;
  elsif saldo > 0 then
    if coalesce(diferencia ->> 'como', '') <> 'nota_de_credito' then
      raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
    end if;
    update public.compras set diferencia = 'nota_de_credito' where id = la_nueva;
    perform public.notas_de_credito_anotar(p.local_id, p.proveedor_id,
      (now() at time zone 'America/Argentina/Buenos_Aires')::date, saldo, null, la_nueva);
  end if;
end;
$$;

revoke all on function public.compras_ajustar_por_pagar(public.compras, uuid, bigint, jsonb)
  from public, anon, authenticated;

create or replace function public.compras_ajustar_lo_pagado(c public.compras, la_nueva uuid,
                                                            el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.gastos;
begin
  if c.por_pagar_id is not null then
    update public.gastos_por_pagar set compra_id = la_nueva where id = c.por_pagar_id;
    select * into g from public.gastos where por_pagar_id = c.por_pagar_id and not anulado;
    if not found then
      perform public.compras_ajustar_por_pagar(c, la_nueva, el_valor, diferencia);
      return;
    end if;
  else
    update public.gastos set compra_id = la_nueva where id = c.gasto_id and not anulado
    returning * into g;
    if not found then
      raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
    end if;
  end if;
  perform public.compras_resolver_diferencia(g, la_nueva, el_valor, diferencia);
end;
$$;
