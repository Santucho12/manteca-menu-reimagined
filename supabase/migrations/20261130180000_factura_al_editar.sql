-- Compras (Santiago, 2026-11-30, pedido 199): al pedir todavia no hay factura; llega con la
-- mercaderia y se anota al editar la compra. compras_editar toma la factura si viene.

create or replace function public.compras_editar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  otros bigint := coalesce((datos ->> 'otros_cargos_centavos')::bigint, 0);
  c public.compras;
  la_nueva uuid;
  el_valor bigint;
  la_factura text;
begin
  perform public.compras_exigir_admin();
  la_nueva := public.compras_ya_cargada(el_local, datos);
  if la_nueva is not null then
    return la_nueva;
  end if;
  select * into c from public.compras
   where id = (datos ->> 'compra_id')::uuid and local_id = el_local
     and estado = 'recibida' and not anulado;
  if not found then
    raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
  end if;
  perform public.compras_controlar_edicion(c, datos -> 'renglones');
  -- La factura llega con la mercaderia: si viene, se anota; si no, queda la que tenia.
  la_factura := case when datos ? 'factura' then nullif(trim(datos ->> 'factura'), '')
                     else c.factura end;
  update public.compras set anulado = true, motivo_anulacion = 'Se corrigió lo que vino',
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
  -- Con la fecha de carga de la vieja: el costo de cada insumo sigue saliendo del mismo orden.
  insert into public.compras (local_id, proveedor_id, estado, fecha, otros_cargos_centavos, factura,
                              gasto_id, por_pagar_id, clave, fecha_creacion)
  values (el_local, c.proveedor_id, 'recibida', c.fecha, otros, la_factura, c.gasto_id,
          c.por_pagar_id, nullif(datos ->> 'clave', '')::uuid, c.fecha_creacion)
  returning id into la_nueva;
  perform public.compras_copiar_renglones(c.id, la_nueva, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) + otros into el_valor
    from public.renglones_de_compra r where r.compra_id = la_nueva;
  if el_valor <= 0 then
    raise exception 'La compra no puede ser de cero' using errcode = 'PU305';
  end if;
  update public.compras set total_centavos = el_valor where id = la_nueva;
  perform set_config('manteca.desde_compras', 'si', true);
  perform public.compras_ajustar_lo_pagado(c, la_nueva, el_valor,
                                           coalesce(datos -> 'diferencia', '{}'::jsonb));
  perform set_config('manteca.desde_compras', '', true);
  return la_nueva;
end;
$$;
