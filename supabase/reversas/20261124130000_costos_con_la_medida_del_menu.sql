-- Reversa del pedido 112: vuelve costos_de_presentacion.unidades y el costo que la usa.
-- Las unidades que se borraron no se recuperan: se rellenan con la medida del Menu (unidades o
-- gramos) y, donde el Menu no tiene ninguna, con 1.

alter table public.costos_de_presentacion add column if not exists unidades numeric(10, 3);
update public.costos_de_presentacion cp
   set unidades = coalesce(p.unidades, p.gramos, 1)
  from public.presentaciones p
 where p.id = cp.presentacion_id and cp.unidades is null;
alter table public.costos_de_presentacion alter column unidades set not null;
alter table public.costos_de_presentacion
  drop constraint if exists costos_de_presentacion_unidades_check;
alter table public.costos_de_presentacion
  add constraint costos_de_presentacion_unidades_check check (unidades > 0);

grant insert (presentacion_id, unidades, agregado_centavos)
  on table public.costos_de_presentacion to authenticated;
grant update (unidades, agregado_centavos) on table public.costos_de_presentacion to authenticated;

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
               when propia.id is not null then
                 case when propia.falta then 'insumo_sin_precio' else 'ok' end
               when base.id is null then 'sin_receta'
               when cp.id is null then 'sin_unidades'
               when base.falta then 'insumo_sin_precio'
               else 'ok'
             end as estado,
             case
               when propia.id is not null then propia.costo + coalesce(cp.agregado_centavos, 0)
               else base.costo * cp.unidades + cp.agregado_centavos
             end as valor
    ) calculo
   where p.local_id = el_local and p.activo;
$$;
