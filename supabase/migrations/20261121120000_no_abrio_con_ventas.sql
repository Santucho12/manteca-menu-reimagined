-- Un dia con ventas no se puede marcar como que el local no abrio (PC312), y si entra una venta a un
-- dia ya marcado, la marca se desactiva sola, como pasa al cargar un cierre. Antes se podia marcar
-- un dia con ventas y el control de cierres lo mostraba como "No abrio".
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
  if exists (select 1 from public.ventas v
              where v.local_id = el_local and v.fecha = la_fecha and not v.anulado) then
    raise exception 'Ese dia tiene ventas' using errcode = 'PC312';
  end if;
  insert into public.dias_sin_abrir (local_id, fecha, marcado_por)
  values (el_local, la_fecha, (select auth.uid()))
  on conflict (local_id, fecha) do update set activo = true, marcado_por = excluded.marcado_por;
end
$$;

create or replace function public.ventas_desmarcar_sin_abrir()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.dias_sin_abrir set activo = false
   where local_id = new.local_id and fecha = new.fecha and activo;
  return new;
end
$$;

drop trigger if exists desmarcar_sin_abrir on public.ventas;
create trigger desmarcar_sin_abrir after insert on public.ventas
  for each row execute function public.ventas_desmarcar_sin_abrir();

revoke all on function public.ventas_desmarcar_sin_abrir() from public, anon, authenticated;

-- Lo que ya estaba marcado con ventas: el local abrio, la marca se desactiva.
update public.dias_sin_abrir d set activo = false
 where d.activo and exists (select 1 from public.ventas v
        where v.local_id = d.local_id and v.fecha = d.fecha and not v.anulado);
