-- Revision de Reportes (pedido 129): cada renglon de una venta guarda el precio que tenia el menu
-- para ese producto en esa forma al guardarse. Lo que se dejo de cobrar compara un precio bajado a
-- mano contra ese precio, y no contra el de hoy: un aumento posterior ya no agranda lo bajado. Las
-- ventas de antes, sin ese precio, siguen comparandose con el menu de hoy.

-- 1. El precio del menu de cada renglon. Nulo en las surtidas, en lo que no tiene producto y en lo
--    cargado antes de esta migracion.
alter table public.renglones_de_venta
  add column if not exists precio_menu_centavos bigint
    check (precio_menu_centavos is null or precio_menu_centavos > 0);

-- 2. Lo anota la base al guardar cada renglon, venga del mostrador, de una venta a mano o de una
--    edicion: el precio propio del producto en esa forma o, si no tiene, el de la categoria.
create or replace function public.ventas_anotar_precio_del_menu()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.precio_menu_centavos is null and new.producto_id is not null
     and new.presentacion_id is not null then
    select coalesce(propio.monto_centavos, comun.monto_centavos)
      into new.precio_menu_centavos
      from public.presentaciones pre
      left join public.precios propio
        on propio.presentacion_id = pre.id and propio.producto_id = new.producto_id and propio.activo
      left join public.precios comun
        on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
     where pre.id = new.presentacion_id;
  end if;
  return new;
end
$$;

revoke all on function public.ventas_anotar_precio_del_menu() from public, anon, authenticated;

drop trigger if exists anotar_precio_del_menu on public.renglones_de_venta;
create trigger anotar_precio_del_menu before insert on public.renglones_de_venta
  for each row execute function public.ventas_anotar_precio_del_menu();

-- 3. Lo que se dejo de cobrar: lo bajado contra el precio del menu al cobrar; sin el, el de hoy.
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
    ), con_menu as (
      select r.venta_id la_venta, r.cantidad, r.precio_unitario_centavos precio,
             coalesce(r.precio_menu_centavos,
                      (select coalesce(propio.monto_centavos, comun.monto_centavos)
                         from public.productos pr
                         join public.presentaciones pre on pre.id = r.presentacion_id and pre.activo
                         left join public.precios propio
                           on propio.presentacion_id = pre.id and propio.producto_id = pr.id
                          and propio.activo
                         left join public.precios comun
                           on comun.presentacion_id = pre.id and comun.producto_id is null
                          and comun.activo
                        where pr.id = r.producto_id and pr.activo)) menu
        from public.renglones_de_venta r
        join ve on ve.id = r.venta_id
       where r.precio_cambiado
    ), bajados as (
      select m.la_venta, sum(round(m.cantidad * (m.menu - m.precio)))::bigint bajado
        from con_menu m
       where m.menu > m.precio
       group by m.la_venta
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
