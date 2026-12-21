-- Reversa de 20261221150000: vuelven las reglas anteriores de corregir compras y pagos. No toca
-- los pagos, las notas ni lo por pagar que ya se corrigieron.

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

create or replace function public.anular_compra_del_gasto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.anulado and not old.anulado and old.compra_id is not null
     and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si' then
    update public.compras
       set anulado = true, motivo_anulacion = left('Se anulo su gasto: ' || new.motivo_anulacion, 300),
           anulado_por = (select auth.uid()), fecha_anulacion = now()
     where id = old.compra_id and not anulado;
  end if;
  return new;
end;
$$;

create or replace function public.gastos_volver_a_por_pagar(el_por_pagar uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  fila public.gastos_por_pagar;
begin
  if not public.es_encargado_o_admin() then
    raise exception 'No tenes permiso para cambiar los gastos' using errcode = '42501';
  end if;
  select * into fila from public.gastos_por_pagar p
   where p.id = el_por_pagar and p.local_id = public.local_del_usuario();
  if not found or not fila.anulado then
    raise exception 'Eso no esta quitado' using errcode = 'PG214';
  end if;
  if fila.compra_id is not null then
    raise exception 'Lo de una compra se vuelve a cargar con lo que vino' using errcode = 'PG215';
  end if;
  perform set_config('manteca.volviendo_a_por_pagar', 'si', true);
  update public.gastos_por_pagar
     set anulado = false, motivo_anulacion = null, anulado_por = null, fecha_anulacion = null
   where id = el_por_pagar;
  perform set_config('manteca.volviendo_a_por_pagar', '', true);
end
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

create or replace function public.reglas_de_gastos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.anulado then
    raise exception 'Un gasto anulado no se cambia' using errcode = 'PG204';
  end if;
  if tg_op = 'UPDATE' and old.compra_id is not null
     and (new.anulado or new.monto_centavos <> old.monto_centavos)
     and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si'
     and coalesce(current_setting('manteca.anulando_cierre', true), '') <> 'si' then
    raise exception 'Es el gasto de una compra: se anula la compra' using errcode = 'PG212';
  end if;
  -- El pago de lo por pagar de una compra tampoco cambia de monto: sale de lo que vino.
  if tg_op = 'UPDATE' and old.por_pagar_id is not null
     and new.monto_centavos <> old.monto_centavos
     and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si'
     and exists (select 1 from public.gastos_por_pagar p
                  where p.id = old.por_pagar_id and p.compra_id is not null) then
    raise exception 'Es el gasto de una compra: se anula la compra' using errcode = 'PG212';
  end if;
  if tg_op = 'UPDATE' and (old.cierre_id is not null or old.anotado_en_el_turno) then
    if (new.monto_centavos <> old.monto_centavos or new.fecha <> old.fecha
        or new.medio_de_pago <> old.medio_de_pago or new.turno is distinct from old.turno)
       and coalesce(current_setting('manteca.desde_caja', true), '') <> 'si' then
      raise exception 'El monto de un gasto de caja se corrige anulando el cierre' using errcode = 'PC305';
    end if;
    if new.anulado and coalesce(current_setting('manteca.anulando_cierre', true), '') <> 'si'
       and coalesce(current_setting('manteca.desde_caja', true), '') <> 'si' then
      raise exception 'Un gasto de caja se anula anulando el cierre' using errcode = 'PC306';
    end if;
  end if;
  if new.anulado then
    if coalesce(trim(new.motivo_anulacion), '') = '' then
      raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
    end if;
    new.anulado_por := (select auth.uid());
    new.fecha_anulacion := now();
    return new;
  end if;
  if new.cierre_id is null and not new.anotado_en_el_turno
     and not (tg_op = 'INSERT' and new.recurrente_id is not null and new.por_pagar_id is null) then
    perform public.gastos_exigir_medio(new.medio_de_pago::text,
      case when tg_op = 'UPDATE' then old.medio_de_pago::text end);
  end if;
  if tg_op = 'INSERT' and (new.recurrente_id is not null or new.cierre_id is not null
                           or new.por_pagar_id is not null or new.anotado_en_el_turno) then
    return new;
  end if;
  if tg_op = 'UPDATE' and (coalesce(current_setting('manteca.desde_compras', true), '') = 'si'
                           or coalesce(current_setting('manteca.desde_caja', true), '') = 'si') then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.categoria_id = old.categoria_id
     and new.proveedor_id is not distinct from old.proveedor_id then
    return new;
  end if;
  perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id, new.proveedor_id,
    case when tg_op = 'UPDATE' then old.proveedor_id end);
  return new;
end
$$;

create or replace function public.reglas_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fijo public.gastos_recurrentes;
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if tg_op = 'UPDATE' then
    if old.anulado then
      -- Lo quitado vuelve a por pagar solo con gastos_volver_a_por_pagar (pedido 172).
      if coalesce(current_setting('manteca.volviendo_a_por_pagar', true), '') = 'si'
         and not new.anulado then
        return new;
      end if;
      raise exception 'Lo anulado no se cambia' using errcode = 'PG204';
    end if;
    if old.compra_id is not null
       and (new.anulado or new.monto_centavos <> old.monto_centavos)
       and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si' then
      raise exception 'Es lo por pagar de una compra: se anula la compra' using errcode = 'PG212';
    end if;
    if new.anulado then
      if coalesce(trim(new.motivo_anulacion), '') = '' then
        raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
      end if;
      if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
        raise exception 'Ya esta pagado: se anula el pago' using errcode = 'PG210';
      end if;
      new.anulado_por := (select auth.uid());
      new.fecha_anulacion := now();
    end if;
    return new;
  end if;
  if new.recurrente_id is null then
    if new.medio_de_pago is not null then
      perform public.gastos_exigir_medio(new.medio_de_pago::text, null);
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, null);
    return new;
  end if;
  select * into fijo from public.gastos_recurrentes r
   where r.id = new.recurrente_id and r.local_id = new.local_id;
  if not found or ((select auth.uid()) is not null and not (
       fijo.activo and new.vencimiento > hoy
       and new.vencimiento >= coalesce(fijo.generar_desde, fijo.primer_vencimiento)
       and public.es_vencimiento_del_fijo(fijo.primer_vencimiento, fijo.frecuencia,
                                          new.vencimiento))) then
    raise exception 'Esa fecha no es un proximo pago del fijo' using errcode = 'PG211';
  end if;
  new.categoria_id := fijo.categoria_id;
  new.proveedor_id := fijo.proveedor_id;
  new.descripcion := fijo.descripcion;
  new.monto_centavos := fijo.monto_centavos;
  new.medio_de_pago := fijo.medio_de_pago;
  return new;
end
$$;

create or replace function public.reglas_de_edicion_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Los procesos y las compras tienen sus propias reglas.
  if (select auth.uid()) is null
     or coalesce(current_setting('manteca.desde_compras', true), '') = 'si' then
    return new;
  end if;
  if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
    raise exception 'Ya esta pagado: se corrige el pago' using errcode = 'PG216';
  end if;
  -- Con otra fecha, el proceso volveria a cargar el vencimiento original del fijo.
  if old.recurrente_id is not null
     and (new.vencimiento <> old.vencimiento or new.categoria_id <> old.categoria_id
          or new.proveedor_id is distinct from old.proveedor_id) then
    raise exception 'La fecha, la categoria y el proveedor son los del fijo'
      using errcode = 'PG217';
  end if;
  if new.categoria_id <> old.categoria_id
     or new.proveedor_id is distinct from old.proveedor_id then
    if old.compra_id is not null then
      raise exception 'Es lo por pagar de una compra: se anula la compra' using errcode = 'PG212';
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, old.proveedor_id);
  end if;
  if new.medio_de_pago is not null and new.medio_de_pago is distinct from old.medio_de_pago then
    perform public.gastos_exigir_medio(new.medio_de_pago::text, old.medio_de_pago::text);
  end if;
  return new;
end
$$;

create or replace function public.reporte_gastos_por_proveedor(desde date, hasta date)
returns table (proveedor_id uuid, proveedor text, gastos bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select g.proveedor_id, coalesce(pr.nombre, 'Sin proveedor'), count(*)::bigint,
           sum(g.monto_centavos)::bigint
      from public.gastos g
      left join public.proveedores pr on pr.id = g.proveedor_id
     where g.local_id = public.local_del_usuario() and not g.anulado
       and g.fecha between desde and hasta
     group by g.proveedor_id, pr.nombre
     order by g.proveedor_id is null, 4 desc, 2;
end
$$;

drop function if exists public.compras_pasar_la_factura(public.compras, text);
drop function if exists public.compras_nota_vigente(uuid, uuid);
drop function if exists public.compras_cuadrar_lo_por_pagar(public.gastos);
drop function if exists public.compras_lo_que_quedo(uuid);
drop function if exists public.vuelve_a_por_pagar(public.gastos_por_pagar);
