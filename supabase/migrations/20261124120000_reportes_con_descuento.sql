-- Los reportes por producto, por categoria y la ganancia suman lo cobrado (pedido 109): el
-- descuento de una venta se reparte entre sus renglones en proporcion a lo que suma cada uno,
-- con el redondeo acumulado para que lo repartido de justo el descuento, sin perder un centavo.

-- Cada renglon de las ventas cerradas y sin anular del periodo, con lo que se cobro de el.
create or replace function public.renglones_cobrados(desde date, hasta date)
returns table (
  venta_id uuid, producto_id uuid, presentacion_id uuid, descripcion text, cantidad numeric,
  costo_unitario_centavos bigint, subtotal_centavos bigint, cobrado_centavos bigint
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
    with r as (
      select r.venta_id, r.producto_id, r.presentacion_id, r.descripcion, r.cantidad,
             r.costo_unitario_centavos costo, r.subtotal_centavos::bigint subtotal,
             v.descuento_centavos::numeric descuento,
             sum(r.subtotal_centavos) over (partition by r.venta_id)::numeric suma,
             sum(r.subtotal_centavos) over (partition by r.venta_id order by r.id
                                            rows unbounded preceding)::numeric acumulado
        from public.renglones_de_venta r
        join public.ventas v on v.id = r.venta_id
       where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
         and v.fecha between desde and hasta
    )
    select r.venta_id, r.producto_id, r.presentacion_id, r.descripcion, r.cantidad, r.costo,
           r.subtotal,
           (r.subtotal - case when r.descuento = 0 or r.suma = 0 then 0
              else round(r.acumulado * r.descuento / r.suma)
                 - round((r.acumulado - r.subtotal) * r.descuento / r.suma) end)::bigint
      from r;
end
$$;

revoke all on function public.renglones_cobrados(date, date) from public, anon;
grant execute on function public.renglones_cobrados(date, date) to authenticated;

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

-- La ganancia se cuenta sobre lo cobrado de lo que tiene costo; lo que no, se dice aparte.
create or replace function public.ganancia_por_producto(desde date, hasta date)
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
