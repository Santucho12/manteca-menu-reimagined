-- Lo que vino se edita (Santiago, 2026-11-30, pedido 190): la version anterior queda anulada y la
-- nueva toma su lugar. Por pagar, lo que se debe sigue a lo que vino; ya pagada, lo pagado no cambia
-- solo y la diferencia se nombra (a favor, perdida, devuelta, pagada o por pagar aparte). Agregar
-- que vino usa la misma regla: lo que falta ya no va solo a otros cargos.

alter table public.compras
  add column if not exists diferencia text check (diferencia in ('a_favor', 'perdida'));

-- Sin clave foranea a gastos: PostgREST veria dos caminos entre gastos y lo por pagar (este y
-- por_pagar_id) y dejaria de saber cual unir en las consultas que ya los unen. Lo escribe solo
-- compras_dejar_por_pagar, con el id del pago.
alter table public.gastos_por_pagar add column if not exists diferencia_de uuid;
create index if not exists gastos_por_pagar_diferencia_de
  on public.gastos_por_pagar (diferencia_de) where diferencia_de is not null;

-- Los articulos de la edicion: los que ya tenia la compra, aunque hoy no se le compren, o los que
-- hoy se le compran a ese proveedor.
create or replace function public.compras_controlar_edicion(c public.compras, renglones jsonb)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if jsonb_array_length(coalesce(renglones, '[]'::jsonb)) = 0 then
    raise exception 'La compra necesita al menos un renglon' using errcode = 'PU303';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where not exists (select 1 from public.renglones_de_compra r
                                 where r.compra_id = c.id
                                   and r.forma_de_compra_id = (e ->> 'forma_de_compra_id')::uuid)
                and not exists (select 1 from public.formas_de_compra f
                                  join public.proveedores_de_formas pf
                                    on pf.forma_de_compra_id = f.id
                                 where f.id = (e ->> 'forma_de_compra_id')::uuid
                                   and f.local_id = c.local_id and f.activo
                                   and pf.proveedor_id = c.proveedor_id and pf.activo)) then
    raise exception 'Esa forma de compra no es de este proveedor' using errcode = 'PU304';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where coalesce((e ->> 'cantidad')::numeric, 0) <= 0) then
    raise exception 'Cada renglon lleva una cantidad' using errcode = 'PU310';
  end if;
end;
$$;

-- Lo pedido sigue igual: el aviso de pedido incompleto compara lo que llego con lo pedido, y lo
-- pedido que se saca queda en cero.
create or replace function public.compras_copiar_renglones(la_vieja uuid, la_nueva uuid,
                                                           renglones jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := (select c.local_id from public.compras c where c.id = la_nueva);
begin
  perform public.compras_cargar_renglones(el_local, la_nueva, renglones);
  update public.renglones_de_compra n set cantidad_pedida = v.cantidad_pedida
    from public.renglones_de_compra v
   where n.compra_id = la_nueva and v.compra_id = la_vieja
     and v.forma_de_compra_id = n.forma_de_compra_id;
  insert into public.renglones_de_compra (local_id, compra_id, forma_de_compra_id, cantidad_pedida)
  select v.local_id, la_nueva, v.forma_de_compra_id, v.cantidad_pedida
    from public.renglones_de_compra v
   where v.compra_id = la_vieja and v.cantidad_pedida is not null
     and not exists (select 1 from public.renglones_de_compra n
                      where n.compra_id = la_nueva
                        and n.forma_de_compra_id = v.forma_de_compra_id);
end;
$$;

-- Me devolvieron la plata o ya se la pague: el pago dice lo que vino. Lo de la caja no se toca.
create or replace function public.compras_corregir_lo_pagado(g public.gastos, el_monto bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if g.cierre_id is not null or g.anotado_en_el_turno then
    raise exception 'Lo que pago la caja se corrige desde la caja' using errcode = 'PU314';
  end if;
  if el_monto <= 0 then
    raise exception 'El pago quedaria en cero' using errcode = 'PU316';
  end if;
  update public.gastos set monto_centavos = el_monto where id = g.id;
  -- Lo por pagar que pago dice lo mismo, por si se anula el pago y vuelve a quedar por pagar.
  update public.gastos_por_pagar set monto_centavos = el_monto where id = g.por_pagar_id;
end;
$$;

-- Vino de mas y se paga despues: un por pagar aparte, a ese proveedor, unido al pago.
create or replace function public.compras_dejar_por_pagar(g public.gastos, la_compra uuid,
                                                          el_monto bigint, vence text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
begin
  if coalesce(vence, '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Elegi cuando vence lo que falta pagar' using errcode = 'PU315';
  end if;
  select * into c from public.compras where id = la_compra;
  insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                       descripcion, proveedor_id, comprobante, diferencia_de)
  values (c.local_id, vence::date, public.compras_mercaderia(c.local_id), el_monto,
          'Diferencia de la compra' || coalesce(' ' || c.factura, ''), c.proveedor_id,
          c.factura, g.id);
end;
$$;

-- La diferencia entre lo pagado (mas lo pagado aparte) y lo que vino: se nombra o se resuelve.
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
  elsif (saldo > 0 and como = 'devuelta') or (saldo < 0 and como = 'pagada') then
    perform public.compras_corregir_lo_pagado(g, g.monto_centavos - saldo);
  elsif saldo < 0 and como = 'por_pagar' then
    perform public.compras_dejar_por_pagar(g, la_compra, -saldo, diferencia ->> 'vencimiento');
  else
    raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
  end if;
end;
$$;

-- La nueva version toma el lugar de la vieja; sin pagar, lo que se debe es lo que vino.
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
      update public.gastos_por_pagar set monto_centavos = el_valor where id = c.por_pagar_id;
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
  update public.compras set anulado = true, motivo_anulacion = 'Se corrigió lo que vino',
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
  -- Con la fecha de carga de la vieja: el costo de cada insumo sigue saliendo del mismo orden.
  insert into public.compras (local_id, proveedor_id, estado, fecha, otros_cargos_centavos, factura,
                              gasto_id, por_pagar_id, clave, fecha_creacion)
  values (el_local, c.proveedor_id, 'recibida', c.fecha, otros, c.factura, c.gasto_id,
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

-- Agregar que vino: los otros cargos se escriben y la diferencia con lo pagado se nombra, como al
-- editar. Al pago de lo que quedo por pagar aparte no se le agrega: lo que vino esta en su compra.
create or replace function public.compras_desde_gasto(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_proveedor uuid := (datos ->> 'proveedor_id')::uuid;
  otros bigint := coalesce((datos ->> 'otros_cargos_centavos')::bigint, 0);
  g public.gastos;
  la_compra uuid;
  el_valor bigint;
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
                      where p.id = ga.por_pagar_id
                        and (p.compra_id is not null or p.diferencia_de is not null));
  if not found then
    raise exception 'Ese gasto no se puede detallar' using errcode = 'PU312';
  end if;
  perform public.compras_controlar(el_local, el_proveedor, datos -> 'renglones');
  insert into public.compras (local_id, proveedor_id, estado, fecha, otros_cargos_centavos, factura,
                              gasto_id, clave)
  values (el_local, el_proveedor, 'recibida', g.fecha, otros, nullif(trim(datos ->> 'factura'), ''),
          g.id, nullif(datos ->> 'clave', '')::uuid)
  returning id into la_compra;
  perform public.compras_cargar_renglones(el_local, la_compra, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) + otros into el_valor
    from public.renglones_de_compra r where r.compra_id = la_compra;
  if el_valor <= 0 then
    raise exception 'La compra no puede ser de cero' using errcode = 'PU305';
  end if;
  update public.compras set total_centavos = el_valor where id = la_compra;
  update public.gastos set categoria_id = public.compras_mercaderia(el_local),
         proveedor_id = el_proveedor, compra_id = la_compra
   where id = g.id
  returning * into g;
  perform set_config('manteca.desde_compras', 'si', true);
  perform public.compras_resolver_diferencia(g, la_compra, el_valor,
                                             coalesce(datos -> 'diferencia', '{}'::jsonb));
  perform set_config('manteca.desde_compras', '', true);
  return la_compra;
end;
$$;

revoke all on function public.compras_controlar_edicion(public.compras, jsonb)
  from public, anon, authenticated;
revoke all on function public.compras_copiar_renglones(uuid, uuid, jsonb)
  from public, anon, authenticated;
revoke all on function public.compras_corregir_lo_pagado(public.gastos, bigint)
  from public, anon, authenticated;
revoke all on function public.compras_dejar_por_pagar(public.gastos, uuid, bigint, text)
  from public, anon, authenticated;
revoke all on function public.compras_resolver_diferencia(public.gastos, uuid, bigint, jsonb)
  from public, anon, authenticated;
revoke all on function public.compras_ajustar_lo_pagado(public.compras, uuid, bigint, jsonb)
  from public, anon, authenticated;
revoke all on function public.compras_editar(jsonb) from public, anon;
grant execute on function public.compras_editar(jsonb) to authenticated;
