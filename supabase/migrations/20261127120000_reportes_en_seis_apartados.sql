-- Reportes en seis apartados (pedido 129): lecturas nuevas para el admin, de su local. Ventas por
-- momento, por medio de pago y por persona; lo que se dejo de cobrar; gastos por proveedor; fijos
-- y variables; y productos de la carta sin ventas. No cambia tablas ni lo que ya leen Inicio y
-- los otros reportes.

-- 1. Lo cerrado y sin anular, por dia de la semana (1 lunes), hora en Argentina y turno. La hora
--    es nula si la venta se cobro otro dia que el suyo (una venta a mano de un dia anterior).
create or replace function public.reporte_ventas_por_momento(desde date, hasta date)
returns table (dia_semana integer, hora integer, turno integer, ventas bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    with m as (
      select extract(isodow from ve.fecha)::integer dia,
             case when (ve.cerrada_en at time zone 'America/Argentina/Buenos_Aires')::date = ve.fecha
                  then extract(hour from ve.cerrada_en at time zone 'America/Argentina/Buenos_Aires')::integer
             end la_hora,
             ve.turno::integer el_turno, ve.total_centavos
        from public.ventas ve
       where ve.local_id = public.local_del_usuario() and ve.estado = 'cerrada' and not ve.anulado
         and ve.fecha between desde and hasta
    )
    select m.dia, m.la_hora, m.el_turno, count(*)::bigint, sum(m.total_centavos)::bigint
      from m
     group by m.dia, m.la_hora, m.el_turno
     order by 1, 2 nulls last, 3;
end
$$;

-- 2. Lo cobrado con cada medio. Lo que los pagos de una venta no cubren (alguna vieja de Fudo)
--    va como sin_medio: lo repartido suma siempre el total de las ventas.
create or replace function public.reporte_ventas_por_medio(desde date, hasta date)
returns table (medio text, ventas bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    with ve as (
      select v.id, v.total_centavos
        from public.ventas v
       where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
         and v.fecha between desde and hasta
    ), cobrado as (
      select p.medio::text el_medio, p.venta_id, p.monto_centavos monto
        from public.pagos_de_venta p join ve on ve.id = p.venta_id
      union all
      select 'sin_medio', ve.id,
             ve.total_centavos - coalesce((select sum(p.monto_centavos) from public.pagos_de_venta p
                                            where p.venta_id = ve.id), 0)
        from ve
    )
    select c.el_medio, count(distinct c.venta_id)::bigint, sum(c.monto)::bigint
      from cobrado c
     where c.monto > 0
     group by c.el_medio
     order by c.el_medio = 'sin_medio', 3 desc, 1;
end
$$;

-- 3. Cada persona: lo que cobro, sus descuentos, sus ventas anuladas y las que edito.
create or replace function public.reporte_ventas_por_persona(desde date, hasta date)
returns table (
  persona_id uuid, persona text, ventas bigint, monto_centavos bigint, descuento_centavos bigint,
  anuladas bigint, anulado_centavos bigint, editadas bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    with ve as (
      select v.* from public.ventas v
       where v.local_id = public.local_del_usuario() and v.estado = 'cerrada'
         and v.fecha between desde and hasta
    ), cobradas as (
      select ve.creado_por quien,
             count(*) filter (where not ve.anulado) n,
             coalesce(sum(ve.total_centavos) filter (where not ve.anulado), 0) monto,
             coalesce(sum(ve.descuento_centavos) filter (where not ve.anulado), 0) descuento,
             count(*) filter (where ve.anulado) n_anuladas,
             coalesce(sum(ve.total_centavos) filter (where ve.anulado), 0) anulado
        from ve group by ve.creado_por
    ), editadas as (
      select ve.editada_por quien, count(*) n
        from ve where ve.editada and not ve.anulado and ve.editada_por is not null
       group by ve.editada_por
    )
    select coalesce(c.quien, e.quien), coalesce(p.nombre, 'Sin persona'), coalesce(c.n, 0)::bigint,
           coalesce(c.monto, 0)::bigint, coalesce(c.descuento, 0)::bigint,
           coalesce(c.n_anuladas, 0)::bigint, coalesce(c.anulado, 0)::bigint, coalesce(e.n, 0)::bigint
      from cobradas c
      full join editadas e on e.quien = c.quien
      left join public.perfiles p on p.id = coalesce(c.quien, e.quien)
     order by coalesce(c.quien, e.quien) is null, 4 desc, 2;
end
$$;

-- 4. Lo que se dejo de cobrar: una fila por venta con descuento, con un precio bajado a mano por
--    debajo del que tiene hoy el menu, anulada o editada. De una anulada cuenta todo su total, y
--    no su descuento ni sus precios bajados.
create or replace function public.reporte_lo_que_no_se_cobro(desde date, hasta date)
returns table (
  venta_id uuid, fecha date, cerrada_en timestamptz, persona text, total_centavos bigint,
  descuento_centavos bigint, motivo_descuento text, bajado_centavos bigint, motivo_precio text,
  anulada boolean, anulada_por text, motivo_anulacion text,
  editada boolean, editada_por text, motivo_edicion text
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    with ve as (
      select v.* from public.ventas v
       where v.local_id = public.local_del_usuario() and v.estado = 'cerrada'
         and v.fecha between desde and hasta
    ), bajados as (
      select r.venta_id la_venta,
             sum(round(r.cantidad * (coalesce(propio.monto_centavos, comun.monto_centavos)
                                     - r.precio_unitario_centavos)))::bigint bajado
        from public.renglones_de_venta r
        join ve on ve.id = r.venta_id
        join public.productos pr on pr.id = r.producto_id and pr.activo
        join public.presentaciones pre on pre.id = r.presentacion_id and pre.activo
        left join public.precios propio
          on propio.presentacion_id = pre.id and propio.producto_id = pr.id and propio.activo
        left join public.precios comun
          on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
       where r.precio_cambiado
         and coalesce(propio.monto_centavos, comun.monto_centavos) > r.precio_unitario_centavos
       group by r.venta_id
    )
    select ve.id, ve.fecha, ve.cerrada_en, cobro.nombre, ve.total_centavos::bigint,
           (case when ve.anulado then 0 else ve.descuento_centavos end)::bigint, ve.motivo_descuento,
           (case when ve.anulado then 0 else coalesce(b.bajado, 0) end)::bigint, ve.motivo_precio,
           ve.anulado, anulo.nombre, ve.motivo_anulacion, ve.editada, edito.nombre, ve.motivo_edicion
      from ve
      left join bajados b on b.la_venta = ve.id
      left join public.perfiles cobro on cobro.id = ve.creado_por
      left join public.perfiles anulo on anulo.id = ve.anulado_por
      left join public.perfiles edito on edito.id = ve.editada_por
     where ve.anulado or ve.editada or ve.descuento_centavos > 0 or coalesce(b.bajado, 0) > 0
     order by ve.fecha desc, ve.cerrada_en desc nulls last, ve.id;
end
$$;

-- 5. Los gastos sin anular de cada proveedor; sin proveedor, al final.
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

-- 6. Fijo es lo que pago un gasto fijo: con su recurrente propio o el de lo por pagar que pago.
create or replace function public.reporte_gastos_fijos(desde date, hasta date)
returns table (fijos_centavos bigint, variables_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select coalesce(sum(g.monto_centavos)
                      filter (where coalesce(g.recurrente_id, pp.recurrente_id) is not null), 0)::bigint,
           coalesce(sum(g.monto_centavos)
                      filter (where coalesce(g.recurrente_id, pp.recurrente_id) is null), 0)::bigint
      from public.gastos g
      left join public.gastos_por_pagar pp on pp.id = g.por_pagar_id
     where g.local_id = public.local_del_usuario() and not g.anulado
       and g.fecha between desde and hasta;
end
$$;

-- 7. Los productos de la carta (activos, visibles, en una categoria activa y visible, con algun
--    precio) sin ningun renglon en una venta cerrada y sin anular del periodo.
create or replace function public.reporte_productos_sin_ventas(desde date, hasta date)
returns table (producto_id uuid, producto text, categoria text)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select p.id, p.nombre, c.nombre
      from public.productos p
      join public.categorias c on c.id = p.categoria_id and c.activo and c.visible
     where p.local_id = public.local_del_usuario() and p.activo and p.visible
       and exists (select 1 from public.precios pc
                     join public.presentaciones pre on pre.id = pc.presentacion_id and pre.activo
                    where pc.activo and pre.categoria_id = p.categoria_id
                      and (pc.producto_id = p.id or pc.producto_id is null))
       and not exists (select 1 from public.renglones_de_venta r
                         join public.ventas v on v.id = r.venta_id
                        where r.producto_id = p.id and v.local_id = p.local_id
                          and v.estado = 'cerrada' and not v.anulado
                          and v.fecha between desde and hasta)
     order by c.orden, p.orden, p.nombre;
end
$$;

revoke all on function
  public.reporte_ventas_por_momento(date, date),
  public.reporte_ventas_por_medio(date, date),
  public.reporte_ventas_por_persona(date, date),
  public.reporte_lo_que_no_se_cobro(date, date),
  public.reporte_gastos_por_proveedor(date, date),
  public.reporte_gastos_fijos(date, date),
  public.reporte_productos_sin_ventas(date, date)
  from public, anon;

grant execute on function
  public.reporte_ventas_por_momento(date, date),
  public.reporte_ventas_por_medio(date, date),
  public.reporte_ventas_por_persona(date, date),
  public.reporte_lo_que_no_se_cobro(date, date),
  public.reporte_gastos_por_proveedor(date, date),
  public.reporte_gastos_fijos(date, date),
  public.reporte_productos_sin_ventas(date, date)
  to authenticated;
