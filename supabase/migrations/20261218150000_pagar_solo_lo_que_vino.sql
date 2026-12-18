-- Pagar solo lo que vino (Santiago, 2026-12-18, pedido 230): en una compra por pagar que vino de
-- menos, ademas de la nota de credito se puede elegir que lo que se debe baje a lo que vino.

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
  como text := coalesce(diferencia ->> 'como', '');
begin
  select * into p from public.gastos_por_pagar where id = c.por_pagar_id;
  -- La nota de una version anterior de la compra se vuelve a calcular.
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select x.id from public.compras x where x.por_pagar_id = p.id);
  saldo := p.monto_centavos - el_valor;
  if saldo < 0 or (saldo > 0 and como = 'pago_menos') then
    update public.gastos_por_pagar set monto_centavos = el_valor where id = p.id;
  elsif saldo > 0 then
    if como <> 'nota_de_credito' then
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
