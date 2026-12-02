-- Reversa de 20261128160000_precio_del_menu_al_cobrar: saca el disparador y la columna (se pierde
-- el precio del menu guardado en cada renglon) y vuelve lo que se dejo de cobrar de 20261127120000,
-- que compara siempre con el menu de hoy.

drop trigger if exists anotar_precio_del_menu on public.renglones_de_venta;
drop function if exists public.ventas_anotar_precio_del_menu();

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

alter table public.renglones_de_venta drop column if exists precio_menu_centavos;
