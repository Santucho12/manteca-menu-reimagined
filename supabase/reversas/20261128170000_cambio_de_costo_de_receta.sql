-- Reversa de 20261128170000_cambio_de_costo_de_receta: vuelve recetas_guardar a como estaba y
-- saca las columnas del cambio de costo (lo anotado se pierde: solo servia para el aviso).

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
  la_receta uuid;
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para hacer esto' using errcode = 'PK300';
  end if;
  perform public.recetas_controlar(el_local, datos);
  select r.id into la_receta from public.recetas r
   where r.producto_id = el_producto and r.presentacion_id is not distinct from la_presentacion;
  if la_receta is null then
    insert into public.recetas (local_id, producto_id, presentacion_id)
    values (el_local, el_producto, la_presentacion) returning id into la_receta;
  end if;
  update public.recetas set rinde = coalesce((datos ->> 'rinde')::numeric, 1),
         desperdicio_porcentaje = coalesce((datos ->> 'desperdicio_porcentaje')::numeric, 0),
         activo = true
   where id = la_receta;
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
  return la_receta;
end;
$$;

drop function if exists public.costo_de_los_renglones(uuid, numeric, numeric);
alter table public.recetas drop column if exists fecha_del_cambio_de_costo;
alter table public.recetas drop column if exists cambio_de_costo_porcentaje;
