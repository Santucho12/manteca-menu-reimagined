-- Reversa de 20261128120000_reportes_surtidas_y_productos_nuevos: no toca datos. Vuelven las
-- lecturas de antes (20261124120000_reportes_con_descuento y 20261127120000_reportes_en_seis_apartados):
-- lo surtido vuelve a "Sin vincular".

create or replace function public.reporte_ventas_por_producto(desde date, hasta date)
returns table (
  producto_id uuid, producto text, categoria_id uuid, categoria text, presentacion text,
  cantidad numeric, monto_centavos bigint
)
language plpgsql
stable
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select r.producto_id, coalesce(p.nombre, r.descripcion), c.id, c.nombre,
           coalesce(pr.nombre, ''), sum(r.cantidad), sum(r.cobrado_centavos)::bigint
      from public.renglones_cobrados(desde, hasta) r
      left join public.productos p on p.id = r.producto_id
      left join public.categorias c on c.id = p.categoria_id
      left join public.presentaciones pr on pr.id = r.presentacion_id
     group by r.producto_id, coalesce(p.nombre, r.descripcion), c.id, c.nombre,
              coalesce(pr.nombre, '')
     order by 7 desc, 2, 5, 1;
end
$$;

create or replace function public.reporte_ventas_por_categoria(desde date, hasta date)
returns table (categoria_id uuid, categoria text, ventas bigint, monto_centavos bigint)
language plpgsql
stable
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select c.id, coalesce(c.nombre, 'Sin vincular'), count(distinct r.venta_id),
           sum(r.cobrado_centavos)::bigint
      from public.renglones_cobrados(desde, hasta) r
      left join public.productos p on p.id = r.producto_id
      left join public.categorias c on c.id = p.categoria_id
     group by c.id, c.nombre
     order by 4 desc, 2, 1;
end
$$;

drop function if exists public.ganancia_por_producto(date, date);
create function public.ganancia_por_producto(desde date, hasta date)
returns table (
  producto_id uuid, producto text, unidades numeric, ventas_centavos bigint,
  costo_centavos bigint, ganancia_centavos bigint, sin_costo integer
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
    select r.producto_id, coalesce(p.nombre, min(r.descripcion)),
           sum(r.cantidad),
           sum(r.cobrado_centavos)::bigint,
           coalesce(sum(round(r.cantidad * r.costo_unitario_centavos)), 0)::bigint,
           (coalesce(sum(r.cobrado_centavos) filter (where r.costo_unitario_centavos is not null), 0)
             - coalesce(sum(round(r.cantidad * r.costo_unitario_centavos)), 0))::bigint,
           (count(*) filter (where r.costo_unitario_centavos is null))::integer
      from public.renglones_cobrados(desde, hasta) r
      left join public.productos p on p.id = r.producto_id
     group by r.producto_id, p.nombre
     order by 6 desc, 2;
end
$$;

drop function if exists public.reporte_productos_sin_ventas(date, date);
create function public.reporte_productos_sin_ventas(desde date, hasta date)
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
  public.ganancia_por_producto(date, date),
  public.reporte_productos_sin_ventas(date, date)
  from public, anon;
grant execute on function
  public.ganancia_por_producto(date, date),
  public.reporte_productos_sin_ventas(date, date)
  to authenticated;
