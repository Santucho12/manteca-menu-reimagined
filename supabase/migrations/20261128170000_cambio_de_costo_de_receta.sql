-- Al guardar una receta, la base anota cuanto movio el costo el cambio (pedido 141): el costo
-- de antes y el de despues, con los mismos precios de insumos, para que Inicio avise un cambio
-- de 30 % o mas. Una receta nueva o sin costo antes queda sin cambio. Nadie lo escribe a mano.

alter table public.recetas add column if not exists cambio_de_costo_porcentaje numeric(10, 2);
alter table public.recetas add column if not exists fecha_del_cambio_de_costo timestamptz;
grant select (cambio_de_costo_porcentaje, fecha_del_cambio_de_costo) on public.recetas
  to authenticated;

-- El costo de una unidad de lo que rinde la receta, con su desperdicio y los precios de hoy;
-- nulo si no lleva insumos o alguno no tiene precio.
create or replace function public.costo_de_los_renglones(
  la_receta uuid, el_rinde numeric, el_desperdicio numeric)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select case when count(*) = 0 or bool_or(c.costo_por_unidad is null) then null
              else sum(rr.cantidad * c.costo_por_unidad) * (1 + el_desperdicio / 100) / el_rinde end
    from public.renglones_de_receta rr
    left join public.costo_de_insumos() c on c.insumo_id = rr.insumo_id
   where rr.receta_id = la_receta and rr.activo;
$$;

revoke all on function public.costo_de_los_renglones(uuid, numeric, numeric)
  from public, anon, authenticated;

create or replace function public.recetas_guardar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_producto uuid := (datos ->> 'producto_id')::uuid;
  la_presentacion uuid := nullif(datos ->> 'presentacion_id', '')::uuid;
  el_rinde numeric := coalesce((datos ->> 'rinde')::numeric, 1);
  el_desperdicio numeric := coalesce((datos ->> 'desperdicio_porcentaje')::numeric, 0);
  la_receta uuid;
  antes numeric;
  despues numeric;
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para hacer esto' using errcode = 'PK300';
  end if;
  perform public.recetas_controlar(el_local, datos);
  select r.id, case when r.activo
                    then public.costo_de_los_renglones(r.id, r.rinde, r.desperdicio_porcentaje) end
    into la_receta, antes
    from public.recetas r
   where r.producto_id = el_producto and r.presentacion_id is not distinct from la_presentacion;
  if la_receta is null then
    insert into public.recetas (local_id, producto_id, presentacion_id)
    values (el_local, el_producto, la_presentacion) returning id into la_receta;
  end if;
  if exists (select 1 from jsonb_array_elements(datos -> 'renglones') e
               join public.insumos i on i.id = (e ->> 'insumo_id')::uuid
              where not i.activo and not exists (
                select 1 from public.renglones_de_receta rr
                 where rr.receta_id = la_receta and rr.insumo_id = i.id)) then
    raise exception 'Reactiva primero el insumo' using errcode = 'PK302';
  end if;
  insert into public.renglones_de_receta (local_id, receta_id, insumo_id, cantidad)
  select el_local, la_receta, (e ->> 'insumo_id')::uuid, (e ->> 'cantidad')::numeric
    from jsonb_array_elements(datos -> 'renglones') e
  on conflict (receta_id, insumo_id)
  do update set cantidad = excluded.cantidad, activo = true;
  update public.renglones_de_receta set activo = false
   where receta_id = la_receta and activo
     and insumo_id not in (select (e ->> 'insumo_id')::uuid
                             from jsonb_array_elements(datos -> 'renglones') e);
  despues := public.costo_de_los_renglones(la_receta, el_rinde, el_desperdicio);
  -- En un solo update, para que la auditoria anote un cambio por guardado.
  update public.recetas set rinde = el_rinde, desperdicio_porcentaje = el_desperdicio,
         activo = true,
         cambio_de_costo_porcentaje = case when antes > 0 and despues is not null
                                           then round((despues - antes) * 100 / antes, 2) end,
         fecha_del_cambio_de_costo = now()
   where id = la_receta;
  return la_receta;
end;
$$;
