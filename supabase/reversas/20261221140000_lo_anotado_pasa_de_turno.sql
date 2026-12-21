-- Reversa de 20261221140000: lo anotado vuelve a verse solo en su turno. Lo que ya paso a otro
-- turno al guardar un cierre queda en ese cierre.
create or replace function public.cierres_guardar_caja(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_fecha date := (datos ->> 'fecha')::date;
  el_turno smallint := coalesce((datos ->> 'turno')::smallint, 2);
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  nuevo uuid;
begin
  perform public.cierres_exigir_quien_carga();
  if la_fecha > hoy then
    raise exception 'No se carga el cierre de un dia que no llego' using errcode = 'PC301';
  end if;
  if la_fecha = hoy and el_turno = 2 and public.caja_mediodia_sin_cerrar(el_local, hoy) then
    raise exception 'Primero va el cierre del mediodia' using errcode = 'PC309';
  end if;
  nuevo := public.cierres_insertar(el_local, datos);
  perform public.cierres_guardar_salidas(el_local, nuevo, la_fecha, el_turno, datos, false);
  return nuevo;
end
$$;

create or replace function public.caja_movimientos_del_turno(
  la_fecha date default null, el_turno smallint default null)
returns table (id uuid, tipo text, monto_centavos bigint, detalle text, categoria_id uuid,
               categoria text, persona text, hora timestamptz, puede_anular boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  e record;
  f date := la_fecha;
  t smallint := el_turno;
begin
  if not (public.es_caja_activa() or public.es_encargado_o_admin()) then
    raise exception 'No tenes permiso para consultar los movimientos' using errcode = '42501';
  end if;
  if f is null or t is null then
    select * into e from public.caja_estado_del_turno(now());
    f := case when e.postergado_hasta is not null then e.fecha_trabada else e.fecha end;
    t := case when e.postergado_hasta is not null then e.turno_trabado else e.turno end;
  end if;
  return query
  select m.id, m.tipo, m.monto_centavos, m.detalle, null::uuid, null::text,
         coalesce(p.nombre, 'Usuario'), m.fecha_creacion,
         coalesce(public.es_encargado_o_admin() or m.creado_por = (select auth.uid()), false)
    from public.movimientos_de_caja m
    left join public.perfiles p on p.id = m.creado_por
   where m.local_id = el_local and m.fecha = f and m.turno = t and not m.anulado
     and not exists (select 1 from public.retiros_de_caja r join public.cierres_de_caja c on c.id = r.cierre_id
                      where r.movimiento_id = m.id and not c.anulado)
     and not exists (select 1 from public.ingresos_de_caja i join public.cierres_de_caja c on c.id = i.cierre_id
                      where i.movimiento_id = m.id and not c.anulado)
  union all
  select g.id, 'gasto'::text, g.monto_centavos, coalesce(g.descripcion, ''), g.categoria_id,
         cat.nombre, coalesce(p.nombre, 'Usuario'), g.fecha_creacion,
         coalesce(public.es_encargado_o_admin() or g.creado_por = (select auth.uid()), false)
    from public.gastos g
    join public.categorias_de_gasto cat on cat.id = g.categoria_id
    left join public.perfiles p on p.id = g.creado_por
   where g.local_id = el_local and g.fecha = f and g.turno = t
     and g.anotado_en_el_turno and not g.anulado and g.cierre_id is null
  order by 8;
end
$$;

drop function if exists public.ventas_ediciones(uuid);
drop function if exists public.caja_traer_lo_anotado(uuid, date, smallint);
drop function if exists public.caja_ya_esta_en_un_cierre(uuid);
drop function if exists public.caja_le_toca_al_turno(uuid, date, smallint, date, smallint);
