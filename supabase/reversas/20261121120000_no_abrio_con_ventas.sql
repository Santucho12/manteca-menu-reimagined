-- Reversa: se puede volver a marcar un dia con ventas y una venta nueva ya no desactiva la marca.
-- Las marcas que la migracion desactivo no se reactivan.
drop trigger if exists desmarcar_sin_abrir on public.ventas;
drop function if exists public.ventas_desmarcar_sin_abrir();

create or replace function public.cierres_marcar_sin_abrir(la_fecha date, marcar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para marcar los dias sin abrir' using errcode = '42501';
  end if;
  if not marcar then
    update public.dias_sin_abrir set activo = false
     where local_id = el_local and fecha = la_fecha and activo;
    return;
  end if;
  if la_fecha > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'Ese dia todavia no llego' using errcode = 'PC308';
  end if;
  if exists (select 1 from public.cierres_de_caja c
              where c.local_id = el_local and c.fecha = la_fecha and not c.anulado) then
    raise exception 'Ese dia tiene un cierre cargado' using errcode = 'PC307';
  end if;
  insert into public.dias_sin_abrir (local_id, fecha, marcado_por)
  values (el_local, la_fecha, (select auth.uid()))
  on conflict (local_id, fecha) do update set activo = true, marcado_por = excluded.marcado_por;
end
$$;
