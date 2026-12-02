-- Reversa de 20261124120000_reportes_con_descuento: los reportes vuelven a sumar el precio
-- de cada renglon, sin repartir el descuento, y se borra renglones_cobrados.

create or replace function public.reporte_ventas_por_producto(desde date, hasta date)
returns table (
  producto_id uuid, producto text, categoria_id uuid, categoria text, presentacion text,
  cantidad numeric, monto_centavos bigint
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
    select r.producto_id, coalesce(p.nombre, r.descripcion), c.id, c.nombre,
           coalesce(pr.nombre, ''), sum(r.cantidad), sum(r.subtotal_centavos)::bigint
      from public.renglones_de_venta r
      join public.ventas v on v.id = r.venta_id
      left join public.productos p on p.id = r.producto_id
      left join public.categorias c on c.id = p.categoria_id
      left join public.presentaciones pr on pr.id = r.presentacion_id
     where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
       and v.fecha between desde and hasta
     group by r.producto_id, coalesce(p.nombre, r.descripcion), c.id, c.nombre,
              coalesce(pr.nombre, '')
     order by 7 desc, 2, 5, 1;
end
$$;

create or replace function public.reporte_ventas_por_categoria(desde date, hasta date)
returns table (categoria_id uuid, categoria text, ventas bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select c.id, coalesce(c.nombre, 'Sin vincular'), count(distinct v.id),
           sum(r.subtotal_centavos)::bigint
      from public.renglones_de_venta r
      join public.ventas v on v.id = r.venta_id
      left join public.productos p on p.id = r.producto_id
      left join public.categorias c on c.id = p.categoria_id
     where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
       and v.fecha between desde and hasta
     group by c.id, c.nombre
     order by 4 desc, 2, 1;
end
$$;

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
           sum(r.subtotal_centavos)::bigint,
           coalesce(sum(round(r.cantidad * r.costo_unitario_centavos)), 0)::bigint,
           (coalesce(sum(r.subtotal_centavos) filter (where r.costo_unitario_centavos is not null), 0)
             - coalesce(sum(round(r.cantidad * r.costo_unitario_centavos)), 0))::bigint,
           (count(*) filter (where r.costo_unitario_centavos is null))::integer
      from public.renglones_de_venta r
      join public.ventas v on v.id = r.venta_id
      left join public.productos p on p.id = r.producto_id
     where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
       and v.fecha between desde and hasta
     group by r.producto_id, p.nombre
     order by 6 desc, 2;
end
$$;

drop function if exists public.renglones_cobrados(date, date);
