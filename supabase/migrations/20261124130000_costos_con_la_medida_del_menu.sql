-- Costos toma del Menu cuanto es cada forma de venta (Docena = 12, Por cuarto = 250 g), que antes
-- tambien se cargaba en Costos (pedido 112). Se borra costos_de_presentacion.unidades: ahi queda
-- solo el agregado. Lo vendido por peso usa el costo de un gramo si su categoria no tiene formas
-- por unidad; si las mezcla, la forma por peso pide su receta propia.

alter table public.costos_de_presentacion drop column if exists unidades;

-- Sin la columna, el admin escribe solo esto: la medida se cambia en el Menu.
grant insert (presentacion_id, agregado_centavos)
  on table public.costos_de_presentacion to authenticated;
grant update (agregado_centavos) on table public.costos_de_presentacion to authenticated;

-- El costo de cada producto activo en cada presentacion activa de su categoria, en centavos
-- redondeados una sola vez (la mitad hacia arriba), o el motivo por el que no lo tiene.
create or replace function public.costos_de_productos_del_local(el_local uuid)
returns table (producto_id uuid, presentacion_id uuid, costo_centavos bigint, estado text)
language sql
stable
security definer
set search_path = ''
as $$
  with insumo_costo as (
    select c.insumo_id, c.costo_por_unidad from public.costo_de_insumos() c
  ), receta_costo as (
    select r.id, r.producto_id, r.presentacion_id,
           sum(rr.cantidad * ic.costo_por_unidad) * (1 + r.desperdicio_porcentaje / 100) / r.rinde
             as costo,
           bool_or(ic.costo_por_unidad is null) as falta
      from public.recetas r
      join public.renglones_de_receta rr on rr.receta_id = r.id and rr.activo
      left join insumo_costo ic on ic.insumo_id = rr.insumo_id
     where r.local_id = el_local and r.activo
     group by r.id
  ), con_unidades as (
    -- En estas categorias la receta del producto rinde en unidades, no en gramos.
    select distinct pr.categoria_id
      from public.presentaciones pr
     where pr.local_id = el_local and pr.activo and pr.unidades is not null
  )
  select p.id, pr.id,
         case when calculo.estado = 'ok' then round(calculo.valor)::bigint end,
         calculo.estado
    from public.productos p
    join public.presentaciones pr on pr.categoria_id = p.categoria_id and pr.activo
    left join receta_costo propia on propia.producto_id = p.id and propia.presentacion_id = pr.id
    left join receta_costo base on base.producto_id = p.id and base.presentacion_id is null
    left join public.costos_de_presentacion cp on cp.presentacion_id = pr.id
    cross join lateral (
      select case
               when pr.unidades is not null then pr.unidades
               when pr.gramos is not null and not exists (
                      select 1 from con_unidades cu where cu.categoria_id = pr.categoria_id)
                 then pr.gramos
             end as medida
    ) forma
    cross join lateral (
      select case
               when propia.id is not null then
                 case when propia.falta then 'insumo_sin_precio' else 'ok' end
               when base.id is null then 'sin_receta'
               when forma.medida is null then 'sin_unidades'
               when base.falta then 'insumo_sin_precio'
               else 'ok'
             end as estado,
             case
               when propia.id is not null then propia.costo + coalesce(cp.agregado_centavos, 0)
               else base.costo * forma.medida + coalesce(cp.agregado_centavos, 0)
             end as valor
    ) calculo
   where p.local_id = el_local and p.activo;
$$;
