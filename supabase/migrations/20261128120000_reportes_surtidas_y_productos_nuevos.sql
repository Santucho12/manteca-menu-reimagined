-- Revision de Reportes (pedido 129): las facturas surtidas no tienen producto, solo la forma de
-- venta de su categoria, y caian en "Sin vincular". Ahora suman a su categoria y por producto van
-- como "<categoria> surtidas". La ganancia suma la categoria de cada fila. Lo que no se vendio no
-- lista lo creado despues del periodo y dice si su categoria vendio surtidas.

-- 1. Por producto: lo surtido, con su categoria y su forma.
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
    select r.producto_id, coalesce(p.nombre, s.nombre || ' surtidas', r.descripcion),
           coalesce(c.id, s.id), coalesce(c.nombre, s.nombre),
           coalesce(pr.nombre, ''), sum(r.cantidad), sum(r.cobrado_centavos)::bigint
      from public.renglones_cobrados(desde, hasta) r
      left join public.productos p on p.id = r.producto_id
      left join public.categorias c on c.id = p.categoria_id
      left join public.presentaciones pr on pr.id = r.presentacion_id
      left join public.categorias s on r.producto_id is null and s.id = pr.categoria_id
     group by r.producto_id, coalesce(p.nombre, s.nombre || ' surtidas', r.descripcion),
              coalesce(c.id, s.id), coalesce(c.nombre, s.nombre), coalesce(pr.nombre, '')
     order by 7 desc, 2, 5, 1;
end
$$;

-- 2. Por categoria: lo surtido suma a la categoria de su forma de venta.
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
    select coalesce(c.id, s.id), coalesce(c.nombre, s.nombre, 'Sin vincular'),
           count(distinct r.venta_id), sum(r.cobrado_centavos)::bigint
      from public.renglones_cobrados(desde, hasta) r
      left join public.productos p on p.id = r.producto_id
      left join public.categorias c on c.id = p.categoria_id
      left join public.presentaciones pr on r.producto_id is null and pr.id = r.presentacion_id
      left join public.categorias s on s.id = pr.categoria_id
     group by coalesce(c.id, s.id), coalesce(c.nombre, s.nombre, 'Sin vincular')
     order by 4 desc, 2, 1;
end
$$;

-- 3. La ganancia, con la categoria de cada fila: lo surtido va aparte de lo no vinculado. Cambia
--    lo que devuelve: se borra y se vuelve a crear.
drop function if exists public.ganancia_por_producto(date, date);
create function public.ganancia_por_producto(desde date, hasta date)
returns table (
  producto_id uuid, categoria_id uuid, producto text, unidades numeric, ventas_centavos bigint,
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
    select r.producto_id, coalesce(p.categoria_id, s.id),
           coalesce(p.nombre, s.nombre || ' surtidas', min(r.descripcion)),
           sum(r.cantidad),
           sum(r.cobrado_centavos)::bigint,
           coalesce(sum(round(r.cantidad * r.costo_unitario_centavos)), 0)::bigint,
           (coalesce(sum(r.cobrado_centavos) filter (where r.costo_unitario_centavos is not null), 0)
             - coalesce(sum(round(r.cantidad * r.costo_unitario_centavos)), 0))::bigint,
           (count(*) filter (where r.costo_unitario_centavos is null))::integer
      from public.renglones_cobrados(desde, hasta) r
      left join public.productos p on p.id = r.producto_id
      left join public.presentaciones pr on r.producto_id is null and pr.id = r.presentacion_id
      left join public.categorias s on s.id = pr.categoria_id
     group by r.producto_id, p.nombre, p.categoria_id, s.id, s.nombre
     order by 7 desc, 3;
end
$$;

-- 4. Lo que no se vendio: sin lo creado despues del periodo, y con si su categoria vendio surtidas
--    (una surtida no dice que producto se llevo).
drop function if exists public.reporte_productos_sin_ventas(date, date);
create function public.reporte_productos_sin_ventas(desde date, hasta date)
returns table (producto_id uuid, producto text, categoria text, categoria_con_surtidas boolean)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select p.id, p.nombre, c.nombre,
           exists (select 1 from public.renglones_de_venta r
                     join public.ventas v on v.id = r.venta_id
                     join public.presentaciones pre on pre.id = r.presentacion_id
                    where r.producto_id is null and pre.categoria_id = p.categoria_id
                      and v.local_id = p.local_id and v.estado = 'cerrada' and not v.anulado
                      and v.fecha between desde and hasta)
      from public.productos p
      join public.categorias c on c.id = p.categoria_id and c.activo and c.visible
     where p.local_id = public.local_del_usuario() and p.activo and p.visible
       and p.fecha_creacion < ((hasta + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires')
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
