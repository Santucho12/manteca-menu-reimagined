-- Un turno sin ventas no pide cierre, y lo que se anoto en el (retiros, ingresos, gastos) se perdia:
-- ahora pasa al turno siguiente, se ve ahi y entra a su cierre (pedido 240). Ademas, quien trabaja
-- en el local lee las ediciones de una venta sin entrar a Auditoria.

-- Si lo anotado en (de_fecha, de_turno) le toca al turno (la_fecha, el_turno): es de ese turno, o de
-- uno anterior que no vendio y sin ningun cierre en el medio.
create or replace function public.caja_le_toca_al_turno(
  el_local uuid, de_fecha date, de_turno smallint, la_fecha date, el_turno smallint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (de_fecha, de_turno) = (la_fecha, el_turno)
      or ((de_fecha, de_turno) < (la_fecha, el_turno)
          and not public.caja_turno_con_ventas(el_local, de_fecha, de_turno)
          and not exists (
            select 1 from public.cierres_de_caja c
             where c.local_id = el_local and not c.anulado
               and (c.fecha, c.turno) >= (de_fecha, de_turno)
               and (c.fecha, c.turno) < (la_fecha, el_turno)));
$$;
revoke all on function public.caja_le_toca_al_turno(uuid, date, smallint, date, smallint)
  from public, anon, authenticated;

-- Si lo anotado ya esta en un cierre que vale.
create or replace function public.caja_ya_esta_en_un_cierre(el_movimiento uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.retiros_de_caja r
                   join public.cierres_de_caja c on c.id = r.cierre_id
                  where r.movimiento_id = el_movimiento and not c.anulado)
      or exists (select 1 from public.ingresos_de_caja i
                   join public.cierres_de_caja c on c.id = i.cierre_id
                  where i.movimiento_id = el_movimiento and not c.anulado);
$$;
revoke all on function public.caja_ya_esta_en_un_cierre(uuid) from public, anon, authenticated;

-- Al cerrar un turno, lo que quedo de los anteriores sin ventas pasa a ser de ese turno: desde ahi
-- entra, se saca o se corrige como lo suyo.
create or replace function public.caja_traer_lo_anotado(
  el_local uuid, la_fecha date, el_turno smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.movimientos_de_caja m
     set fecha = la_fecha, turno = el_turno
   where m.local_id = el_local and not m.anulado
     and (m.fecha, m.turno) < (la_fecha, el_turno)
     and public.caja_le_toca_al_turno(el_local, m.fecha, m.turno, la_fecha, el_turno)
     and not public.caja_ya_esta_en_un_cierre(m.id);
  perform set_config('manteca.desde_caja', 'si', true);
  update public.gastos g
     set fecha = la_fecha, turno = el_turno
   where g.local_id = el_local and g.anotado_en_el_turno and not g.anulado and g.cierre_id is null
     and (g.fecha, g.turno) < (la_fecha, el_turno)
     and public.caja_le_toca_al_turno(el_local, g.fecha, g.turno, la_fecha, el_turno);
  perform set_config('manteca.desde_caja', '', true);
end
$$;
revoke all on function public.caja_traer_lo_anotado(uuid, date, smallint)
  from public, anon, authenticated;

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
  perform public.caja_traer_lo_anotado(el_local, la_fecha, el_turno);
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
   where m.local_id = el_local and not m.anulado and (m.fecha, m.turno) <= (f, t)
     and public.caja_le_toca_al_turno(el_local, m.fecha, m.turno, f, t)
     and not public.caja_ya_esta_en_un_cierre(m.id)
  union all
  select g.id, 'gasto'::text, g.monto_centavos, coalesce(g.descripcion, ''), g.categoria_id,
         cat.nombre, coalesce(p.nombre, 'Usuario'), g.fecha_creacion,
         coalesce(public.es_encargado_o_admin() or g.creado_por = (select auth.uid()), false)
    from public.gastos g
    join public.categorias_de_gasto cat on cat.id = g.categoria_id
    left join public.perfiles p on p.id = g.creado_por
   where g.local_id = el_local and g.anotado_en_el_turno and not g.anulado and g.cierre_id is null
     and (g.fecha, g.turno) <= (f, t)
     and public.caja_le_toca_al_turno(el_local, g.fecha, g.turno, f, t)
  order by 8;
end
$$;

-- Lo que quedo en Auditoria de una venta del local, para el historial de su ficha.
create or replace function public.ventas_ediciones(la_venta uuid)
returns table (fecha timestamptz, persona text, motivo text, antes jsonb, despues jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.trabaja_en_el_local() then
    raise exception 'No tenes permiso para ver las ventas' using errcode = '42501';
  end if;
  return query
  select a.fecha, p.nombre, a.motivo, a.antes, a.despues
    from public.auditoria a
    left join public.perfiles p on p.id = a.usuario_id
   where a.local_id = public.local_del_usuario() and a.tabla = 'ventas'
     and a.registro_id = la_venta::text and a.accion = 'cambio'
   order by a.fecha;
end
$$;
revoke all on function public.ventas_ediciones(uuid) from public, anon;
grant execute on function public.ventas_ediciones(uuid) to authenticated;
