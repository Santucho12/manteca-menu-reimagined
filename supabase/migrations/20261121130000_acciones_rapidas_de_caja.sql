-- Acciones rapidas de la caja (pedido 105): retiros, ingresos y gastos anotados en el turno, en el
-- momento en que pasan. Lo anotado viene cargado en el cierre del turno, donde se corrige o se saca.
-- El gasto es un gasto: va a Gastos con su categoria y medio efectivo_caja. El retiro y el ingreso
-- quedan en la caja y suman o restan al efectivo esperado del cierre.

-- 1. Retiros e ingresos anotados en el turno, antes de que exista su cierre.
create table if not exists public.movimientos_de_caja (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  fecha date not null,
  turno smallint not null check (turno in (1, 2)),
  tipo text not null check (tipo in ('retiro', 'ingreso')),
  monto_centavos bigint not null check (monto_centavos > 0),
  detalle text not null check (char_length(detalle) between 1 and 80),
  creado_por uuid not null default auth.uid() references public.perfiles (id),
  anulado boolean not null default false,
  motivo_anulacion text check (motivo_anulacion is null or char_length(motivo_anulacion) <= 300),
  anulado_por uuid references public.perfiles (id),
  fecha_anulacion timestamptz,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists movimientos_de_caja_local_turno
  on public.movimientos_de_caja (local_id, fecha, turno);

drop trigger if exists marcar_actualizacion on public.movimientos_de_caja;
create trigger marcar_actualizacion before update on public.movimientos_de_caja
  for each row execute function public.marcar_actualizacion();

drop trigger if exists auditar on public.movimientos_de_caja;
create trigger auditar after insert or update on public.movimientos_de_caja
  for each row execute function public.auditar('anulado_por', 'fecha_anulacion');

-- 2. Lo que entro a la caja en el turno, como retiros_de_caja pero al reves.
create table if not exists public.ingresos_de_caja (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  cierre_id uuid not null references public.cierres_de_caja (id),
  monto_centavos bigint not null check (monto_centavos > 0),
  detalle text not null check (char_length(detalle) between 1 and 80),
  movimiento_id uuid references public.movimientos_de_caja (id),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists ingresos_de_caja_cierre on public.ingresos_de_caja (cierre_id);
create unique index if not exists ingresos_de_caja_movimiento
  on public.ingresos_de_caja (cierre_id, movimiento_id) where movimiento_id is not null;

drop trigger if exists marcar_actualizacion on public.ingresos_de_caja;
create trigger marcar_actualizacion before update on public.ingresos_de_caja
  for each row execute function public.marcar_actualizacion();

drop trigger if exists auditar on public.ingresos_de_caja;
create trigger auditar after insert or update on public.ingresos_de_caja
  for each row execute function public.auditar();

-- 3. De donde vino cada renglon del cierre, y el turno de cada gasto de la caja.
alter table public.retiros_de_caja
  add column if not exists movimiento_id uuid references public.movimientos_de_caja (id);
create unique index if not exists retiros_de_caja_movimiento
  on public.retiros_de_caja (cierre_id, movimiento_id) where movimiento_id is not null;

-- Un gasto de la caja guarda su turno y si se anoto en el momento. Solo lo escriben las funciones de
-- la caja: ningun rol tiene grant de escritura sobre estas columnas.
alter table public.gastos add column if not exists turno smallint;
alter table public.gastos add column if not exists anotado_en_el_turno boolean not null default false;
create index if not exists gastos_turno_anotado
  on public.gastos (local_id, fecha, turno) where anotado_en_el_turno;

-- 4. Permisos y RLS: el admin lee los movimientos de su local; Caja los lee por funcion.
alter table public.movimientos_de_caja enable row level security;
alter table public.ingresos_de_caja enable row level security;

revoke all on table public.movimientos_de_caja, public.ingresos_de_caja from anon, authenticated;
grant select on table public.movimientos_de_caja, public.ingresos_de_caja to authenticated;

drop policy if exists "movimientos_de_caja: el admin ve los de su local" on public.movimientos_de_caja;
create policy "movimientos_de_caja: el admin ve los de su local" on public.movimientos_de_caja
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "ingresos_de_caja: se ven con su cierre" on public.ingresos_de_caja;
create policy "ingresos_de_caja: se ven con su cierre" on public.ingresos_de_caja
  for select to authenticated
  using (exists (select 1 from public.cierres_de_caja c where c.id = cierre_id));

-- 5. La categoria de un gasto de la caja: del local, activa y elegida (no la de sistema).
create or replace function public.caja_exigir_categoria(el_local uuid, la_categoria uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if la_categoria is null or not exists (
       select 1 from public.categorias_de_gasto c
        where c.id = la_categoria and c.local_id = el_local and c.activo and not c.de_sistema) then
    raise exception 'Esa categoria no esta disponible' using errcode = 'PG201';
  end if;
end
$$;

create or replace function public.caja_categorias_de_gasto()
returns table (id uuid, nombre text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para consultar las categorias' using errcode = '42501';
  end if;
  return query
  select c.id, c.nombre
    from public.categorias_de_gasto c
   where c.local_id = public.local_del_usuario() and c.activo and not c.de_sistema
   order by c.nombre;
end
$$;

-- 6. Anotar un retiro, un ingreso o un gasto en el turno que esta abierto.
create or replace function public.caja_anotar_movimiento(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_tipo text := datos ->> 'tipo';
  el_monto bigint := (datos ->> 'monto_centavos')::bigint;
  el_detalle text := trim(coalesce(datos ->> 'detalle', ''));
  e record;
  la_fecha date;
  el_turno smallint;
  nuevo uuid;
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para anotar movimientos' using errcode = '42501';
  end if;
  if el_tipo is null or el_tipo not in ('retiro', 'ingreso', 'gasto') then
    raise exception 'Tipo de movimiento invalido' using errcode = '22023';
  end if;
  if coalesce(el_monto, 0) <= 0 then
    raise exception 'El monto debe ser mayor que cero' using errcode = '22023';
  end if;
  if el_detalle = '' then
    raise exception 'Escribi el detalle' using errcode = '22023';
  end if;
  select * into e from public.caja_estado_del_turno(now());
  if e.motivo = 'cerrada' then
    raise exception 'La caja de hoy ya cerro' using errcode = 'PC313';
  end if;
  -- Mientras se posterga el cierre, lo anotado queda en el turno que se esta por cerrar.
  la_fecha := case when e.postergado_hasta is not null then e.fecha_trabada else e.fecha end;
  el_turno := case when e.postergado_hasta is not null then e.turno_trabado else e.turno end;
  if public.caja_turno_con_cierre(el_local, la_fecha, el_turno) then
    raise exception 'La caja de este turno ya cerro' using errcode = 'PC313';
  end if;
  if el_tipo = 'gasto' then
    perform public.caja_exigir_categoria(el_local, (datos ->> 'categoria_id')::uuid);
    insert into public.gastos (local_id, fecha, turno, categoria_id, monto_centavos, descripcion,
                               medio_de_pago, anotado_en_el_turno)
    values (el_local, la_fecha, el_turno, (datos ->> 'categoria_id')::uuid, el_monto, el_detalle,
            'efectivo_caja', true)
    returning id into nuevo;
  else
    insert into public.movimientos_de_caja (local_id, fecha, turno, tipo, monto_centavos, detalle)
    values (el_local, la_fecha, el_turno, el_tipo, el_monto, el_detalle)
    returning id into nuevo;
  end if;
  return nuevo;
end
$$;

-- 7. Anular algo anotado, con motivo, mientras el turno no tenga cierre. Despues se corrige
--    editando el cierre.
create or replace function public.caja_anular_movimiento(el_id uuid, el_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_usuario uuid := (select auth.uid());
  m public.movimientos_de_caja;
  g public.gastos;
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para anular movimientos' using errcode = '42501';
  end if;
  if coalesce(trim(el_motivo), '') = '' then
    raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
  end if;
  select * into m from public.movimientos_de_caja where id = el_id and local_id = el_local;
  if found then
    if m.anulado then raise exception 'Ya esta anulado' using errcode = 'PC320'; end if;
    if not (public.es_admin_activo() or m.creado_por = el_usuario) then
      raise exception 'Solo quien lo anoto o el admin puede anularlo' using errcode = '42501';
    end if;
    if public.caja_turno_con_cierre(el_local, m.fecha, m.turno) then
      raise exception 'El turno ya cerro: se corrige editando el cierre' using errcode = 'PC318';
    end if;
    update public.movimientos_de_caja
       set anulado = true, motivo_anulacion = trim(el_motivo), anulado_por = el_usuario,
           fecha_anulacion = now()
     where id = el_id;
    return;
  end if;
  select * into g from public.gastos
   where id = el_id and local_id = el_local and anotado_en_el_turno;
  if not found then
    raise exception 'No se encontro lo anotado' using errcode = 'PC319';
  end if;
  if g.anulado then raise exception 'Ya esta anulado' using errcode = 'PC320'; end if;
  if not (public.es_admin_activo() or g.creado_por = el_usuario) then
    raise exception 'Solo quien lo anoto o el admin puede anularlo' using errcode = '42501';
  end if;
  if g.cierre_id is not null or public.caja_turno_con_cierre(el_local, g.fecha, g.turno) then
    raise exception 'El turno ya cerro: se corrige editando el cierre' using errcode = 'PC318';
  end if;
  perform set_config('manteca.desde_caja', 'si', true);
  update public.gastos
     set anulado = true, motivo_anulacion = trim(el_motivo)
   where id = el_id;
  perform set_config('manteca.desde_caja', '', true);
end
$$;

-- 8. Lo anotado en el turno que todavia no esta en un cierre. Sin fecha ni turno, el turno de ahora.
create or replace function public.caja_movimientos_del_turno(
  la_fecha date default null, el_turno smallint default null)
returns table (
  id uuid, tipo text, monto_centavos bigint, detalle text, categoria_id uuid, categoria text,
  persona text, hora timestamptz
)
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
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para consultar los movimientos' using errcode = '42501';
  end if;
  if f is null or t is null then
    select * into e from public.caja_estado_del_turno(now());
    f := case when e.postergado_hasta is not null then e.fecha_trabada else e.fecha end;
    t := case when e.postergado_hasta is not null then e.turno_trabado else e.turno end;
  end if;
  return query
  select m.id, m.tipo, m.monto_centavos, m.detalle, null::uuid, null::text,
         coalesce(p.nombre, 'Usuario'), m.fecha_creacion
    from public.movimientos_de_caja m
    left join public.perfiles p on p.id = m.creado_por
   where m.local_id = el_local and m.fecha = f and m.turno = t and not m.anulado
     and not exists (select 1 from public.retiros_de_caja r join public.cierres_de_caja c on c.id = r.cierre_id
                      where r.movimiento_id = m.id and not c.anulado)
     and not exists (select 1 from public.ingresos_de_caja i join public.cierres_de_caja c on c.id = i.cierre_id
                      where i.movimiento_id = m.id and not c.anulado)
  union all
  select g.id, 'gasto'::text, g.monto_centavos, coalesce(g.descripcion, ''), g.categoria_id,
         cat.nombre, coalesce(p.nombre, 'Usuario'), g.fecha_creacion
    from public.gastos g
    join public.categorias_de_gasto cat on cat.id = g.categoria_id
    left join public.perfiles p on p.id = g.creado_por
   where g.local_id = el_local and g.fecha = f and g.turno = t
     and g.anotado_en_el_turno and not g.anulado and g.cierre_id is null
  order by 8;
end
$$;

-- 9. Los retiros y los ingresos del cierre: los del formulario, mas lo anotado que la persona no vio.
--    Lo anotado que se vio (o que ya estaba en el cierre) y quedo sin renglon se saco a proposito:
--    se anula. Al editar, los cambios de retiros e ingresos quedan en la auditoria.
create or replace function public.cierres_guardar_movimientos(
  el_local uuid, el_cierre uuid, la_fecha date, el_turno smallint, datos jsonb, vistos uuid[],
  editando boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  retiros_antes jsonb;
  ingresos_antes jsonb;
  previos uuid[];
begin
  select coalesce(jsonb_agg(jsonb_build_object('monto_centavos', monto_centavos, 'quien', quien)
                            order by monto_centavos, quien), '[]')
    into retiros_antes from public.retiros_de_caja where cierre_id = el_cierre;
  select coalesce(jsonb_agg(jsonb_build_object('monto_centavos', monto_centavos, 'detalle', detalle)
                            order by monto_centavos, detalle), '[]')
    into ingresos_antes from public.ingresos_de_caja where cierre_id = el_cierre;
  previos := array(select movimiento_id from public.retiros_de_caja
                    where cierre_id = el_cierre and movimiento_id is not null
                   union select movimiento_id from public.ingresos_de_caja
                    where cierre_id = el_cierre and movimiento_id is not null);
  delete from public.retiros_de_caja where cierre_id = el_cierre;
  delete from public.ingresos_de_caja where cierre_id = el_cierre;
  insert into public.retiros_de_caja (local_id, cierre_id, monto_centavos, quien, movimiento_id)
  select el_local, el_cierre, (r ->> 'monto_centavos')::bigint, trim(r ->> 'quien'),
         nullif(r ->> 'movimiento_id', '')::uuid
    from jsonb_array_elements(coalesce(datos -> 'retiros', '[]')) r;
  insert into public.ingresos_de_caja (local_id, cierre_id, monto_centavos, detalle, movimiento_id)
  select el_local, el_cierre, (i ->> 'monto_centavos')::bigint, trim(i ->> 'detalle'),
         nullif(i ->> 'movimiento_id', '')::uuid
    from jsonb_array_elements(coalesce(datos -> 'ingresos', '[]')) i;
  -- Un renglon que dice venir de lo anotado tiene que ser una anotacion vigente de este turno.
  if exists (
    select 1 from (
      select movimiento_id, 'retiro'::text as tipo from public.retiros_de_caja
       where cierre_id = el_cierre and movimiento_id is not null
      union all
      select movimiento_id, 'ingreso'::text from public.ingresos_de_caja
       where cierre_id = el_cierre and movimiento_id is not null) r
     where not exists (select 1 from public.movimientos_de_caja m
                        where m.id = r.movimiento_id and m.local_id = el_local and m.fecha = la_fecha
                          and m.turno = el_turno and m.tipo = r.tipo and not m.anulado)) then
    raise exception 'Lo anotado en el turno cambio' using errcode = 'PC319';
  end if;
  update public.movimientos_de_caja m
     set anulado = true, motivo_anulacion = 'Se saco al guardar el cierre de caja',
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where m.local_id = el_local and m.fecha = la_fecha and m.turno = el_turno and not m.anulado
     and (m.id = any (vistos) or m.id = any (previos))
     and not exists (select 1 from public.retiros_de_caja r
                      where r.cierre_id = el_cierre and r.movimiento_id = m.id)
     and not exists (select 1 from public.ingresos_de_caja i
                      where i.cierre_id = el_cierre and i.movimiento_id = m.id);
  insert into public.retiros_de_caja (local_id, cierre_id, monto_centavos, quien, movimiento_id)
  select el_local, el_cierre, m.monto_centavos, m.detalle, m.id
    from public.movimientos_de_caja m
   where m.local_id = el_local and m.fecha = la_fecha and m.turno = el_turno
     and m.tipo = 'retiro' and not m.anulado
     and not exists (select 1 from public.retiros_de_caja r
                      where r.cierre_id = el_cierre and r.movimiento_id = m.id);
  insert into public.ingresos_de_caja (local_id, cierre_id, monto_centavos, detalle, movimiento_id)
  select el_local, el_cierre, m.monto_centavos, m.detalle, m.id
    from public.movimientos_de_caja m
   where m.local_id = el_local and m.fecha = la_fecha and m.turno = el_turno
     and m.tipo = 'ingreso' and not m.anulado
     and not exists (select 1 from public.ingresos_de_caja i
                      where i.cierre_id = el_cierre and i.movimiento_id = m.id);
  if editando then
    perform public.cierres_auditar_salidas(el_local, el_cierre, retiros_antes, ingresos_antes);
  end if;
end
$$;

-- Deja en la auditoria lo que cambio de retiros e ingresos al editar un cierre.
create or replace function public.cierres_auditar_salidas(
  el_local uuid, el_cierre uuid, retiros_antes jsonb, ingresos_antes jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  retiros_ahora jsonb;
  ingresos_ahora jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('monto_centavos', monto_centavos, 'quien', quien)
                            order by monto_centavos, quien), '[]')
    into retiros_ahora from public.retiros_de_caja where cierre_id = el_cierre;
  select coalesce(jsonb_agg(jsonb_build_object('monto_centavos', monto_centavos, 'detalle', detalle)
                            order by monto_centavos, detalle), '[]')
    into ingresos_ahora from public.ingresos_de_caja where cierre_id = el_cierre;
  if retiros_antes is distinct from retiros_ahora then
    insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues)
    values (el_local, (select auth.uid()), 'cierres_de_caja', el_cierre::text, 'cambio',
            jsonb_build_object('retiros', retiros_antes), jsonb_build_object('retiros', retiros_ahora));
  end if;
  if ingresos_antes is distinct from ingresos_ahora then
    insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues)
    values (el_local, (select auth.uid()), 'cierres_de_caja', el_cierre::text, 'cambio',
            jsonb_build_object('ingresos', ingresos_antes), jsonb_build_object('ingresos', ingresos_ahora));
  end if;
end
$$;

-- 10. Los gastos del cierre: cada renglon con gasto_id corrige un gasto anotado (o ya del cierre);
--     el que no tiene, es nuevo. Lo anotado que se vio y quedo sin renglon se anula; lo que no se
--     vio entra solo. La categoria que se elige tiene que estar disponible; la pantalla la pide siempre.
create or replace function public.cierres_guardar_gastos(
  el_local uuid, el_cierre uuid, la_fecha date, el_turno smallint, datos jsonb, vistos uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g jsonb;
  el_gasto uuid;
  la_categoria uuid;
  quedan uuid[] := '{}';
begin
  for g in select value from jsonb_array_elements(coalesce(datos -> 'gastos', '[]')) loop
    el_gasto := nullif(g ->> 'gasto_id', '')::uuid;
    la_categoria := nullif(g ->> 'categoria_id', '')::uuid;
    -- Una categoria elegida tiene que estar disponible; la que el gasto ya tenia se respeta (los
    -- cierres de antes la traen sin clasificar). Sin categoria, queda sin clasificar como siempre.
    if la_categoria is not null
       and not exists (select 1 from public.gastos x where x.id = el_gasto and x.categoria_id = la_categoria) then
      perform public.caja_exigir_categoria(el_local, la_categoria);
    end if;
    la_categoria := coalesce(la_categoria,
      (select c.id from public.categorias_de_gasto c where c.local_id = el_local and c.de_sistema limit 1));
    if el_gasto is null then
      insert into public.gastos (local_id, fecha, turno, categoria_id, monto_centavos, descripcion,
                                 medio_de_pago, cierre_id)
      values (el_local, la_fecha, el_turno, la_categoria,
              (g ->> 'monto_centavos')::bigint, trim(g ->> 'descripcion'), 'efectivo_caja', el_cierre)
      returning id into el_gasto;
    else
      update public.gastos
         set cierre_id = el_cierre, categoria_id = la_categoria,
             monto_centavos = (g ->> 'monto_centavos')::bigint, descripcion = trim(g ->> 'descripcion')
       where id = el_gasto and local_id = el_local and not anulado
         and (cierre_id = el_cierre
              or (cierre_id is null and anotado_en_el_turno and fecha = la_fecha and turno = el_turno));
      if not found then
        raise exception 'Lo anotado en el turno cambio' using errcode = 'PC319';
      end if;
    end if;
    quedan := quedan || el_gasto;
  end loop;
  update public.gastos
     set anulado = true, motivo_anulacion = 'Se saco al guardar el cierre de caja'
   where local_id = el_local and not anulado and id <> all (quedan)
     and (cierre_id = el_cierre
          or (cierre_id is null and anotado_en_el_turno and fecha = la_fecha and turno = el_turno
              and id = any (vistos)));
  update public.gastos set cierre_id = el_cierre
   where local_id = el_local and not anulado and id <> all (quedan) and cierre_id is null
     and anotado_en_el_turno and fecha = la_fecha and turno = el_turno;
end
$$;

-- Lo que guardar y editar un cierre comparten para sus retiros, ingresos y gastos.
create or replace function public.cierres_guardar_salidas(
  el_local uuid, el_cierre uuid, la_fecha date, el_turno smallint, datos jsonb,
  editando boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  vistos uuid[] := array(select v::uuid
                           from jsonb_array_elements_text(coalesce(datos -> 'vistos', '[]')) v);
begin
  perform set_config('manteca.desde_caja', 'si', true);
  perform public.cierres_guardar_movimientos(el_local, el_cierre, la_fecha, el_turno, datos, vistos,
                                             editando);
  perform public.cierres_guardar_gastos(el_local, el_cierre, la_fecha, el_turno, datos, vistos);
  perform set_config('manteca.desde_caja', '', true);
end
$$;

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

create or replace function public.cierres_editar_caja(el_id uuid, datos jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_cierre public.cierres_de_caja;
begin
  select * into el_cierre from public.cierres_de_caja where id = el_id;
  if not found or not (public.es_admin_activo() and el_cierre.local_id = public.local_del_usuario()) then
    raise exception 'No tenes permiso para editar este cierre' using errcode = '42501';
  end if;
  if el_cierre.anulado then
    raise exception 'Un cierre anulado no se cambia' using errcode = 'PC303';
  end if;
  update public.cierres_de_caja set
    fondo_inicial_centavos = (datos ->> 'fondo_inicial_centavos')::bigint,
    efectivo_centavos = (datos ->> 'efectivo_centavos')::bigint,
    credito_centavos = coalesce((datos ->> 'credito_centavos')::bigint, 0),
    debito_centavos = coalesce((datos ->> 'debito_centavos')::bigint, 0),
    qr_centavos = coalesce((datos ->> 'qr_centavos')::bigint, 0),
    transferencia_centavos = coalesce((datos ->> 'transferencia_centavos')::bigint, 0),
    queda_en_caja_centavos = (datos ->> 'queda_en_caja_centavos')::bigint,
    comentario = nullif(trim(datos ->> 'comentario'), '')
  where id = el_id;
  perform public.cierres_guardar_salidas(el_cierre.local_id, el_id, el_cierre.fecha,
                                         el_cierre.turno, datos, true);
end
$$;

-- 11. Anular un cierre devuelve al turno los gastos que se anotaron en el momento (siguen siendo
--     gastos) y anula los que se agregaron al cerrar, como siempre.
create or replace function public.anular_gastos_del_cierre()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.anulado and not old.anulado then
    perform set_config('manteca.anulando_cierre', 'si', true);
    update public.gastos set cierre_id = null
     where cierre_id = new.id and anotado_en_el_turno and not anulado;
    update public.gastos
       set anulado = true, motivo_anulacion = 'Se anulo el cierre de caja: ' || new.motivo_anulacion
     where cierre_id = new.id and not anotado_en_el_turno and not anulado;
    perform set_config('manteca.anulando_cierre', '', true);
  end if;
  return new;
end
$$;

-- 12. Las reglas de un gasto de la caja valen tambien antes de que tenga su cierre.
create or replace function public.reglas_de_gastos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.anulado then
    raise exception 'Un gasto anulado no se cambia' using errcode = 'PG204';
  end if;
  if tg_op = 'UPDATE' and old.compra_id is not null
     and (new.anulado or new.monto_centavos <> old.monto_centavos)
     and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si'
     and coalesce(current_setting('manteca.anulando_cierre', true), '') <> 'si' then
    raise exception 'Es el gasto de una compra: se anula la compra' using errcode = 'PG212';
  end if;
  if tg_op = 'UPDATE' and (old.cierre_id is not null or old.anotado_en_el_turno) then
    if (new.monto_centavos <> old.monto_centavos or new.fecha <> old.fecha
        or new.medio_de_pago <> old.medio_de_pago or new.turno is distinct from old.turno)
       and coalesce(current_setting('manteca.desde_caja', true), '') <> 'si' then
      raise exception 'El monto de un gasto de caja se corrige anulando el cierre' using errcode = 'PC305';
    end if;
    if new.anulado and coalesce(current_setting('manteca.anulando_cierre', true), '') <> 'si'
       and coalesce(current_setting('manteca.desde_caja', true), '') <> 'si' then
      raise exception 'Un gasto de caja se anula anulando el cierre' using errcode = 'PC306';
    end if;
  end if;
  if new.anulado then
    if coalesce(trim(new.motivo_anulacion), '') = '' then
      raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
    end if;
    new.anulado_por := (select auth.uid());
    new.fecha_anulacion := now();
    return new;
  end if;
  if new.cierre_id is null and not new.anotado_en_el_turno
     and not (tg_op = 'INSERT' and new.recurrente_id is not null and new.por_pagar_id is null) then
    perform public.gastos_exigir_medio(new.medio_de_pago::text,
      case when tg_op = 'UPDATE' then old.medio_de_pago::text end);
  end if;
  if tg_op = 'INSERT' and (new.recurrente_id is not null or new.cierre_id is not null
                           or new.por_pagar_id is not null or new.anotado_en_el_turno) then
    return new;
  end if;
  if tg_op = 'UPDATE' and (coalesce(current_setting('manteca.desde_compras', true), '') = 'si'
                           or coalesce(current_setting('manteca.desde_caja', true), '') = 'si') then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.categoria_id = old.categoria_id
     and new.proveedor_id is not distinct from old.proveedor_id then
    return new;
  end if;
  perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id, new.proveedor_id,
    case when tg_op = 'UPDATE' then old.proveedor_id end);
  return new;
end
$$;

-- 13. Cada cierre suma lo que entro a la caja: el efectivo esperado lo cuenta.
drop function if exists public.cierres_con_resultado(date, date, uuid);
create function public.cierres_con_resultado(desde date, hasta date, persona uuid default null)
returns table (
  id uuid, fecha date, turno smallint, cargado_por uuid, persona_nombre text, anulado boolean,
  motivo_anulacion text, comentario text,
  fondo_inicial_centavos bigint, efectivo_centavos bigint, credito_centavos bigint,
  debito_centavos bigint, qr_centavos bigint, transferencia_centavos bigint,
  queda_en_caja_centavos bigint, retiros_centavos bigint, gastos_centavos bigint,
  ingresos_centavos bigint,
  ventas_efectivo_centavos bigint, ventas_credito_centavos bigint, ventas_debito_centavos bigint,
  ventas_qr_centavos bigint, ventas_transferencia_centavos bigint, tolerancia_centavos bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return query
  select c.id, c.fecha, c.turno, c.cargado_por, p.nombre, c.anulado, c.motivo_anulacion, c.comentario,
    c.fondo_inicial_centavos, c.efectivo_centavos, c.credito_centavos, c.debito_centavos,
    c.qr_centavos, c.transferencia_centavos, c.queda_en_caja_centavos,
    coalesce((select sum(r.monto_centavos) from public.retiros_de_caja r where r.cierre_id = c.id), 0)::bigint,
    coalesce((select sum(g.monto_centavos) from public.gastos g where g.cierre_id = c.id and not g.anulado), 0)::bigint,
    coalesce((select sum(i.monto_centavos) from public.ingresos_de_caja i where i.cierre_id = c.id), 0)::bigint,
    coalesce(v.efectivo, 0)::bigint, coalesce(v.credito, 0)::bigint, coalesce(v.debito, 0)::bigint,
    coalesce(v.qr, 0)::bigint, coalesce(v.transferencia, 0)::bigint,
    coalesce((select k.tolerancia_centavos from public.configuracion_de_caja k where k.local_id = c.local_id), 50000)
  from public.cierres_de_caja c
  join public.perfiles p on p.id = c.cargado_por
  left join lateral (
    select sum(pv.monto_centavos) filter (where pv.medio = 'efectivo') as efectivo,
           sum(pv.monto_centavos) filter (where pv.medio = 'credito') as credito,
           sum(pv.monto_centavos) filter (where pv.medio = 'debito') as debito,
           sum(pv.monto_centavos) filter (where pv.medio = 'qr') as qr,
           sum(pv.monto_centavos) filter (where pv.medio = 'transferencia') as transferencia
      from public.ventas ve
      join public.pagos_de_venta pv on pv.venta_id = ve.id
     where ve.local_id = c.local_id and ve.fecha = c.fecha and ve.turno = c.turno
       and ve.estado = 'cerrada' and not ve.anulado and ve.en_la_caja
  ) v on true
  where c.fecha between desde and hasta
    and (persona is null or c.cargado_por = persona)
    and ((public.es_admin_activo() and c.local_id = public.local_del_usuario())
         or (c.cargado_por = (select auth.uid()) and public.es_caja_activa()))
  order by c.fecha desc, c.turno desc, c.fecha_creacion desc;
end
$$;

-- 14. Quien puede llamar a que. Lo interno (recibe el local por parametro) no lo llama nadie desde
--     afuera: en Supabase `authenticated` conserva el permiso por defecto, asi que se le saca aca.
revoke all on function
  public.caja_exigir_categoria(uuid, uuid),
  public.cierres_guardar_movimientos(uuid, uuid, date, smallint, jsonb, uuid[], boolean),
  public.cierres_auditar_salidas(uuid, uuid, jsonb, jsonb),
  public.cierres_guardar_gastos(uuid, uuid, date, smallint, jsonb, uuid[]),
  public.cierres_guardar_salidas(uuid, uuid, date, smallint, jsonb, boolean)
  from public, anon, authenticated;

revoke all on function
  public.caja_categorias_de_gasto(),
  public.caja_anotar_movimiento(jsonb),
  public.caja_anular_movimiento(uuid, text),
  public.caja_movimientos_del_turno(date, smallint),
  public.cierres_con_resultado(date, date, uuid)
  from public, anon;

grant execute on function
  public.caja_categorias_de_gasto(),
  public.caja_anotar_movimiento(jsonb),
  public.caja_anular_movimiento(uuid, text),
  public.caja_movimientos_del_turno(date, smallint),
  public.cierres_con_resultado(date, date, uuid)
  to authenticated;
