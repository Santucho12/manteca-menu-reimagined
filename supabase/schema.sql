-- Esquema completo de la base del Sistema Manteca, al dia con la ultima migracion
-- (20261202120000_auditoria_sin_busqueda). Se actualiza en el mismo cambio que cada
-- migracion.

-- Tipos

do $$
begin
  create type public.rol_usuario as enum ('invitado', 'caja', 'encargado', 'admin');
exception
  when duplicate_object then null;
end
$$;

-- Tablas

create table if not exists public.locales (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 100),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create table if not exists public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  local_id uuid not null references public.locales (id),
  nombre text not null check (char_length(nombre) between 1 and 100),
  email text not null unique,
  rol public.rol_usuario not null default 'invitado',
  activo boolean not null default true,
  debe_cambiar_contrasena boolean not null default false,
  -- Los invitados que esperan un rol van primero en la lista de Usuarios.
  pendiente boolean generated always as (rol = 'invitado' and activo) stored,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists perfiles_local_rol_activo on public.perfiles (local_id, rol, activo);

-- Lo que el servidor anota con la clave secreta antes de resetear una contrasena o corregir un
-- email: asi la base sabe que lo pidio un admin (o la siembra de pruebas) y no la persona.
create table if not exists public.acciones_de_cuenta (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('reseteo', 'correccion', 'siembra')),
  por uuid references public.perfiles (id) on delete set null,
  fecha_uso timestamptz,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists acciones_de_cuenta_cuenta
  on public.acciones_de_cuenta (cuenta_id, fecha_creacion desc);
create index if not exists acciones_de_cuenta_por on public.acciones_de_cuenta (por);

create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  local_id uuid references public.locales (id),
  usuario_id uuid references public.perfiles (id) on delete set null,
  tabla text not null,
  registro_id text not null,
  accion text not null check (accion in (
    'alta', 'cambio', 'anulacion', 'desactivacion', 'reactivacion',
    'reseteo_de_contrasena', 'cambio_de_contrasena'
  )),
  antes jsonb,
  despues jsonb,
  motivo text,
  fecha timestamptz not null default now()
);

create index if not exists auditoria_local_fecha on public.auditoria (local_id, fecha desc);
create index if not exists auditoria_registro on public.auditoria (tabla, registro_id);
create index if not exists auditoria_usuario on public.auditoria (usuario_id);

-- Funciones que usan las politicas

create or replace function public.local_del_usuario()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select local_id from public.perfiles where id = (select auth.uid())
$$;

create or replace function public.es_admin_activo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol = 'admin' and activo
  )
$$;

create or replace function public.rol_de_cuenta_nueva(cuentas bigint)
returns public.rol_usuario
language sql
immutable
set search_path = ''
as $$
  select case
    when cuentas = 0 then 'admin'::public.rol_usuario
    else 'invitado'::public.rol_usuario
  end
$$;

-- Auditoria y fecha de actualizacion

create or replace function public.marcar_actualizacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.fecha_actualizacion := now();
  return new;
end
$$;

create or replace function public.auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ignoradas text[] := array_append(tg_argv, 'fecha_actualizacion');
  fila jsonb := to_jsonb(new);
  autor uuid := coalesce(
    (select auth.uid()),
    nullif(current_setting('manteca.usuario', true), '')::uuid
  );
  antes jsonb;
  despues jsonb;
  accion text;
begin
  if tg_op = 'INSERT' then
    despues := fila - ignoradas;
    accion := 'alta';
  else
    select jsonb_object_agg(n.key, o.value), jsonb_object_agg(n.key, n.value)
      into antes, despues
      from jsonb_each(fila) n
      join jsonb_each(to_jsonb(old)) o on o.key = n.key
     where n.value is distinct from o.value
       and not (n.key = any (ignoradas));
    if antes is null then
      return new;
    end if;
    accion := case
      when despues ? 'anulado' and (despues ->> 'anulado')::boolean then 'anulacion'
      when despues ? 'activo' and not (despues ->> 'activo')::boolean then 'desactivacion'
      when despues ? 'activo' then 'reactivacion'
      else 'cambio'
    end;
  end if;
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues, motivo)
  values (
    coalesce(fila ->> 'local_id', case when tg_table_name = 'locales' then fila ->> 'id' end)::uuid,
    autor,
    tg_table_name,
    fila ->> 'id',
    accion,
    antes,
    despues,
    case when accion = 'anulacion' then fila ->> 'motivo_anulacion' end
  );
  return new;
end
$$;

-- Cuentas de Supabase Auth

create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cuentas bigint;
begin
  -- Serializa las altas: dos cuentas nuevas a la vez no pueden quedar las dos como admin.
  perform pg_advisory_xact_lock(hashtext('manteca.crear_perfil'));
  select count(*) into cuentas from public.perfiles;
  -- Quien se registra es el autor de su propia alta.
  perform set_config('manteca.usuario', new.id::text, true);
  insert into public.perfiles (id, local_id, nombre, email, rol)
  values (
    new.id,
    (select id from public.locales order by fecha_creacion, id limit 1),
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), split_part(new.email, '@', 1)), 100),
    lower(new.email),
    public.rol_de_cuenta_nueva(cuentas)
  );
  perform set_config('manteca.usuario', '', true);
  return new;
end
$$;

create or replace function public.usar_accion(cuenta uuid, tipos text[], out tipo text, out por uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Vale una sola vez y solo si es reciente: una que quedo sin usar no habilita cambios despues.
  update public.acciones_de_cuenta a
     set fecha_uso = now()
   where a.id = (
     select b.id from public.acciones_de_cuenta b
      where b.cuenta_id = cuenta
        and b.tipo = any (tipos)
        and b.fecha_uso is null
        and b.fecha_creacion > now() - interval '10 minutes'
      order by b.fecha_creacion desc
      limit 1
      for update skip locked
   )
  returning a.tipo, a.por into tipo, por;
end
$$;

create or replace function public.registrar_cambio_de_contrasena(cuenta uuid, tipo text, por uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  es_reseteo boolean := coalesce(tipo = 'reseteo', false);
  -- Sin accion anotada la cambio la propia persona. La siembra queda a nombre del sistema.
  autor uuid := case when tipo is null then cuenta else por end;
begin
  update public.perfiles set debe_cambiar_contrasena = es_reseteo where id = cuenta;
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion)
  select p.local_id, autor, 'perfiles', cuenta::text,
         case when es_reseteo then 'reseteo_de_contrasena' else 'cambio_de_contrasena' end
    from public.perfiles p
   where p.id = cuenta;
end
$$;

create or replace function public.sincronizar_cuenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  usada record;
begin
  if new.email is distinct from old.email then
    select * into usada from public.usar_accion(new.id, array['correccion']);
    if usada.tipo is null then
      raise exception 'El email de una cuenta lo cambia un administrador' using errcode = 'PM003';
    end if;
    perform set_config('manteca.usuario', coalesce(usada.por::text, ''), true);
    update public.perfiles set email = lower(new.email) where id = new.id;
  end if;
  -- Sin contrasena anterior no es un cambio: es la primera que se pone.
  if new.encrypted_password is distinct from old.encrypted_password
     and coalesce(old.encrypted_password, '') <> '' then
    select * into usada from public.usar_accion(new.id, array['reseteo', 'siembra']);
    perform public.registrar_cambio_de_contrasena(new.id, usada.tipo, usada.por);
  end if;
  perform set_config('manteca.usuario', '', true);
  return new;
end
$$;

-- Reglas de los perfiles

create or replace function public.reglas_de_perfiles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  otros_admins bigint;
begin
  if (select auth.uid()) = new.id
     and (new.rol is distinct from old.rol or new.activo is distinct from old.activo) then
    raise exception 'No podes cambiar tu propio rol ni desactivarte' using errcode = 'PM001';
  end if;
  if old.rol = 'admin' and old.activo and not (new.rol = 'admin' and new.activo) then
    -- Un bloqueo por local: dos admins que se bajan a la vez no lo dejan sin ninguno.
    perform pg_advisory_xact_lock(hashtext('manteca.admins'), hashtext(old.local_id::text));
    select count(*) into otros_admins
      from public.perfiles
     where local_id = old.local_id and rol = 'admin' and activo and id <> old.id;
    if otros_admins = 0 then
      raise exception 'Tiene que quedar al menos un administrador activo' using errcode = 'PM002';
    end if;
  end if;
  return new;
end
$$;

-- Triggers

drop trigger if exists al_crear_cuenta on auth.users;
create trigger al_crear_cuenta after insert on auth.users
  for each row execute function public.crear_perfil();

drop trigger if exists al_actualizar_cuenta on auth.users;
create trigger al_actualizar_cuenta before update on auth.users
  for each row execute function public.sincronizar_cuenta();

drop trigger if exists marcar_actualizacion on public.locales;
create trigger marcar_actualizacion before update on public.locales
  for each row execute function public.marcar_actualizacion();

drop trigger if exists marcar_actualizacion on public.perfiles;
create trigger marcar_actualizacion before update on public.perfiles
  for each row execute function public.marcar_actualizacion();

drop trigger if exists marcar_actualizacion on public.acciones_de_cuenta;
create trigger marcar_actualizacion before update on public.acciones_de_cuenta
  for each row execute function public.marcar_actualizacion();

drop trigger if exists reglas on public.perfiles;
create trigger reglas before update on public.perfiles
  for each row execute function public.reglas_de_perfiles();

drop trigger if exists auditar on public.locales;
create trigger auditar after insert or update on public.locales
  for each row execute function public.auditar();

drop trigger if exists auditar on public.perfiles;
create trigger auditar after insert or update on public.perfiles
  for each row execute function public.auditar('debe_cambiar_contrasena', 'pendiente', 'busqueda');

-- Permisos

alter table public.locales enable row level security;
alter table public.perfiles enable row level security;
alter table public.acciones_de_cuenta enable row level security;
alter table public.auditoria enable row level security;

revoke all on table public.locales, public.perfiles, public.acciones_de_cuenta, public.auditoria
  from anon, authenticated;
grant select on table public.locales to authenticated;
grant select on table public.perfiles to authenticated;
grant update (nombre, rol, activo) on table public.perfiles to authenticated;
grant select on table public.auditoria to authenticated;
-- acciones_de_cuenta queda sin grants ni policies: solo la usan el servidor y la base.

revoke all on function
  public.local_del_usuario(),
  public.es_admin_activo(),
  public.rol_de_cuenta_nueva(bigint),
  public.marcar_actualizacion(),
  public.auditar(),
  public.crear_perfil(),
  public.usar_accion(uuid, text[]),
  public.registrar_cambio_de_contrasena(uuid, text, uuid),
  public.sincronizar_cuenta(),
  public.reglas_de_perfiles()
  from public, anon, authenticated;
-- Las policies las ejecutan con el rol de quien consulta: sin este permiso, toda lectura falla.
grant execute on function public.local_del_usuario(), public.es_admin_activo() to authenticated;
grant execute on function public.rol_de_cuenta_nueva(bigint) to service_role;

drop policy if exists "locales: el admin activo ve su local" on public.locales;
create policy "locales: el admin activo ve su local" on public.locales
  for select to authenticated
  using ((select public.es_admin_activo()) and id = (select public.local_del_usuario()));

-- Una sola policy de lectura: con dos, Postgres evalua las dos en cada consulta.
drop policy if exists "perfiles: cada uno ve el suyo y el admin activo los de su local" on public.perfiles;
create policy "perfiles: cada uno ve el suyo y el admin activo los de su local" on public.perfiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  );

drop policy if exists "perfiles: el admin activo edita los de su local" on public.perfiles;
create policy "perfiles: el admin activo edita los de su local" on public.perfiles
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "auditoria: el admin activo ve la de su local" on public.auditoria;
create policy "auditoria: el admin activo ve la de su local" on public.auditoria
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- Menu (1 de 5): las tablas de categorias, presentaciones, productos, precios y aumentos.
-- El admin activo las lee en su local; nadie escribe directo: las funciones de las
-- migraciones siguientes hacen cada cambio entero o no lo hacen.

do $$
begin
  create type public.etiqueta_de_producto as enum ('mas_vendido', 'artesanal', 'nuevo');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.categorias (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  nombre text not null check (char_length(nombre) between 1 and 100),
  subtitulo text check (subtitulo is null or char_length(subtitulo) between 1 and 100),
  -- Una ruta de public/menu (carga inicial) o un objeto del bucket fotos-del-menu.
  foto text check (foto is null or char_length(foto) between 1 and 300),
  icono text not null check (icono in (
    '🥐', '🧈', '🍞', '🥨', '☕', '➕', '🥖', '🥯', '🍩', '🍪', '🧁', '🍰', '🥧', '🥪', '🍵', '🧃'
  )),
  orden integer not null,
  visible boolean not null default false,
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists categorias_local_orden on public.categorias (local_id, orden);

-- Las formas en que se vende lo de una categoria. Sacar una es desactivarla: sus precios
-- quedan guardados y dejan de mostrarse.
create table if not exists public.presentaciones (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  categoria_id uuid not null references public.categorias (id),
  nombre text not null check (char_length(nombre) between 1 and 50),
  orden integer not null,
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists presentaciones_categoria on public.presentaciones (categoria_id, orden);
create index if not exists presentaciones_local on public.presentaciones (local_id);

create table if not exists public.productos (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  categoria_id uuid not null references public.categorias (id),
  nombre text not null check (char_length(nombre) between 1 and 100),
  descripcion text check (descripcion is null or char_length(descripcion) between 1 and 300),
  etiqueta public.etiqueta_de_producto,
  orden integer not null,
  visible boolean not null default false,
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists productos_categoria on public.productos (categoria_id, orden);
create index if not exists productos_local on public.productos (local_id);

-- Sin producto es el precio compartido de la categoria. Una sola fila por presentacion y
-- producto: quitar un precio lo desactiva y volver a cargarlo lo reactiva.
create table if not exists public.precios (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  presentacion_id uuid not null references public.presentaciones (id),
  producto_id uuid references public.productos (id),
  -- Pesos enteros para el publico, guardados en centavos.
  monto_centavos bigint not null check (monto_centavos > 0 and monto_centavos % 100 = 0),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  constraint precios_unicos unique nulls not distinct (presentacion_id, producto_id)
);

create index if not exists precios_producto on public.precios (producto_id);
create index if not exists precios_local on public.precios (local_id);

create table if not exists public.aumentos (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  porcentaje integer not null check (porcentaje between -50 and 200 and porcentaje <> 0),
  redondeo_centavos bigint not null check (redondeo_centavos in (1000, 5000, 10000, 50000)),
  -- Vacio: el aumento fue sobre todo el menu.
  categoria_id uuid references public.categorias (id),
  usuario_id uuid references public.perfiles (id) on delete set null,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists aumentos_local on public.aumentos (local_id, fecha_creacion desc);
create index if not exists aumentos_categoria on public.aumentos (categoria_id);
create index if not exists aumentos_usuario on public.aumentos (usuario_id);

-- Triggers

drop trigger if exists marcar_actualizacion on public.categorias;
create trigger marcar_actualizacion before update on public.categorias
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.presentaciones;
create trigger marcar_actualizacion before update on public.presentaciones
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.productos;
create trigger marcar_actualizacion before update on public.productos
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.precios;
create trigger marcar_actualizacion before update on public.precios
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.aumentos;
create trigger marcar_actualizacion before update on public.aumentos
  for each row execute function public.marcar_actualizacion();

drop trigger if exists auditar on public.categorias;
create trigger auditar after insert or update on public.categorias
  for each row execute function public.auditar();
drop trigger if exists auditar on public.presentaciones;
create trigger auditar after insert or update on public.presentaciones
  for each row execute function public.auditar();
drop trigger if exists auditar on public.productos;
create trigger auditar after insert or update on public.productos
  for each row execute function public.auditar();
drop trigger if exists auditar on public.precios;
create trigger auditar after insert or update on public.precios
  for each row execute function public.auditar();
drop trigger if exists auditar on public.aumentos;
create trigger auditar after insert or update on public.aumentos
  for each row execute function public.auditar();

-- Permisos

alter table public.categorias enable row level security;
alter table public.presentaciones enable row level security;
alter table public.productos enable row level security;
alter table public.precios enable row level security;
alter table public.aumentos enable row level security;

revoke all on table public.categorias, public.presentaciones, public.productos, public.precios,
  public.aumentos from anon, authenticated;
grant select on table public.categorias, public.presentaciones, public.productos, public.precios,
  public.aumentos to authenticated;

drop policy if exists "categorias: el admin activo ve las de su local" on public.categorias;
create policy "categorias: el admin activo ve las de su local" on public.categorias
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "presentaciones: el admin activo ve las de su local" on public.presentaciones;
create policy "presentaciones: el admin activo ve las de su local" on public.presentaciones
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "productos: el admin activo ve los de su local" on public.productos;
create policy "productos: el admin activo ve los de su local" on public.productos
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "precios: el admin activo ve los de su local" on public.precios;
create policy "precios: el admin activo ve los de su local" on public.precios
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "aumentos: el admin activo ve los de su local" on public.aumentos;
create policy "aumentos: el admin activo ve los de su local" on public.aumentos
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- Menu (2 de 5): el bucket de las fotos de las categorias. Se lee publico (son las fotos del
-- menu); sube solo el admin activo, a la carpeta de su local. Nadie cambia ni borra: una foto
-- reemplazada queda guardada.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-del-menu', 'fotos-del-menu', true, 10485760,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "fotos-del-menu: el admin activo sube a su local" on storage.objects;
create policy "fotos-del-menu: el admin activo sube a su local" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos-del-menu'
    and (select public.es_admin_activo())
    and (storage.foldername(name))[1] = (select public.local_del_usuario())::text
  );

-- Menu (3 de 5): guardar una categoria o un producto, entero o nada. Un producto visible
-- nunca queda sin precio: si el cambio lo deja asi, la funcion pide confirmar (PM101) y, con
-- la confirmacion, lo oculta.

create or replace function public.menu_exigir_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para hacer esto' using errcode = 'PM100';
  end if;
  return public.local_del_usuario();
end
$$;

-- Tiene precio si alguna presentacion activa de su categoria tiene uno propio o el compartido.
create or replace function public.tiene_precio(el_producto uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.productos p
      join public.presentaciones pre on pre.categoria_id = p.categoria_id and pre.activo
      join public.precios pr on pr.presentacion_id = pre.id and pr.activo
       and (pr.producto_id = p.id or pr.producto_id is null)
     where p.id = el_producto
  )
$$;

create or replace function public.menu_validar_foto(la_foto text, el_local uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if la_foto is null or la_foto = '' then
    return null;
  end if;
  if la_foto ~ '^/menu/[A-Za-z0-9._-]+$' then
    return la_foto;
  end if;
  if (storage.foldername(la_foto))[1] = el_local::text and exists (
    select 1 from storage.objects o where o.bucket_id = 'fotos-del-menu' and o.name = la_foto
  ) then
    return la_foto;
  end if;
  raise exception 'La foto no existe o no es de este local' using errcode = 'PM106';
end
$$;

-- Sin monto, el precio se desactiva y el producto vuelve a heredar el de la categoria.
create or replace function public.menu_poner_precio(
  el_local uuid, la_presentacion uuid, el_producto uuid, monto bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if monto is null then
    update public.precios set activo = false
     where presentacion_id = la_presentacion and producto_id is not distinct from el_producto
       and activo;
    return;
  end if;
  insert into public.precios (local_id, presentacion_id, producto_id, monto_centavos)
  values (el_local, la_presentacion, el_producto, monto)
  on conflict on constraint precios_unicos
  do update set monto_centavos = excluded.monto_centavos, activo = true;
end
$$;

create or replace function public.menu_ocultar_sin_precio(las_categorias uuid[], confirmar boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  sin_precio jsonb;
begin
  select coalesce(jsonb_agg(p.nombre order by p.orden, p.id), '[]'::jsonb) into sin_precio
    from public.productos p
   where p.categoria_id = any (las_categorias) and p.visible and p.activo
     and not public.tiene_precio(p.id);
  if jsonb_array_length(sin_precio) > 0 and not confirmar then
    raise exception 'Hay productos que quedan sin precio'
      using errcode = 'PM101', detail = sin_precio::text;
  end if;
  update public.productos set visible = false
   where categoria_id = any (las_categorias) and visible and activo
     and not public.tiene_precio(id);
  return sin_precio;
end
$$;

create or replace function public.menu_escribir_categoria(el_local uuid, datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  la_categoria uuid := nullif(datos ->> 'id', '')::uuid;
  nueva_foto text := public.menu_validar_foto(datos ->> 'foto', el_local);
begin
  if la_categoria is null then
    insert into public.categorias (local_id, nombre, subtitulo, foto, icono, orden)
    values (el_local, datos ->> 'nombre', nullif(datos ->> 'subtitulo', ''), nueva_foto,
            datos ->> 'icono',
            (select coalesce(max(c.orden) + 1, 0) from public.categorias c where c.local_id = el_local))
    returning id into la_categoria;
    return la_categoria;
  end if;
  update public.categorias
     set nombre = datos ->> 'nombre', subtitulo = nullif(datos ->> 'subtitulo', ''),
         foto = nueva_foto, icono = datos ->> 'icono'
   where id = la_categoria and local_id = el_local and activo;
  if not found then
    raise exception 'No encontramos esa categoria' using errcode = 'PM100';
  end if;
  return la_categoria;
end
$$;

-- Las presentaciones llegan en el orden de la pantalla. Las activas que no vienen se sacan.
create or replace function public.menu_escribir_presentaciones(
  el_local uuid, la_categoria uuid, lista jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  posicion integer := 0;
  la_presentacion uuid;
  conservadas uuid[] := '{}';
begin
  if jsonb_typeof(lista) is distinct from 'array' or jsonb_array_length(lista) = 0 then
    raise exception 'La categoria necesita al menos una presentacion' using errcode = '23514';
  end if;
  for item in select value from jsonb_array_elements(lista) loop
    la_presentacion := nullif(item ->> 'id', '')::uuid;
    if la_presentacion is null then
      insert into public.presentaciones (local_id, categoria_id, nombre, orden)
      values (el_local, la_categoria, item ->> 'nombre', posicion)
      returning id into la_presentacion;
    else
      update public.presentaciones set nombre = item ->> 'nombre', orden = posicion, activo = true
       where id = la_presentacion and categoria_id = la_categoria;
      if not found then
        raise exception 'No encontramos esa presentacion' using errcode = 'PM100';
      end if;
    end if;
    perform public.menu_poner_precio(el_local, la_presentacion, null,
                                     (item ->> 'monto_compartido_centavos')::bigint);
    conservadas := conservadas || la_presentacion;
    posicion := posicion + 1;
  end loop;
  update public.presentaciones set activo = false
   where categoria_id = la_categoria and activo and not (id = any (conservadas));
end
$$;

create or replace function public.menu_guardar_categoria(datos jsonb, confirmar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.menu_exigir_admin();
  la_categoria uuid := public.menu_escribir_categoria(el_local, datos);
begin
  perform public.menu_escribir_presentaciones(el_local, la_categoria, datos -> 'presentaciones');
  return jsonb_build_object(
    'id', la_categoria,
    'ocultados', public.menu_ocultar_sin_precio(array[la_categoria], confirmar)
  );
end
$$;

create or replace function public.menu_escribir_producto(el_local uuid, datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_producto uuid := nullif(datos ->> 'id', '')::uuid;
  la_categoria uuid := (datos ->> 'categoria_id')::uuid;
  anterior uuid;
  siguiente integer;
begin
  if not exists (select 1 from public.categorias c
                  where c.id = la_categoria and c.local_id = el_local and c.activo) then
    raise exception 'La categoria no existe o esta desactivada' using errcode = 'PM106';
  end if;
  select coalesce(max(p.orden) + 1, 0) into siguiente
    from public.productos p where p.categoria_id = la_categoria;
  if el_producto is null then
    insert into public.productos (local_id, categoria_id, nombre, descripcion, etiqueta, orden)
    values (el_local, la_categoria, datos ->> 'nombre', nullif(datos ->> 'descripcion', ''),
            nullif(datos ->> 'etiqueta', '')::public.etiqueta_de_producto, siguiente)
    returning id into el_producto;
    return el_producto;
  end if;
  select p.categoria_id into anterior
    from public.productos p where p.id = el_producto and p.local_id = el_local and p.activo;
  if not found then
    raise exception 'No encontramos ese producto' using errcode = 'PM100';
  end if;
  update public.productos
     set categoria_id = la_categoria, nombre = datos ->> 'nombre',
         descripcion = nullif(datos ->> 'descripcion', ''),
         etiqueta = nullif(datos ->> 'etiqueta', '')::public.etiqueta_de_producto,
         orden = case when anterior = la_categoria then orden else siguiente end
   where id = el_producto;
  return el_producto;
end
$$;

create or replace function public.menu_escribir_precios_del_producto(
  el_local uuid, el_producto uuid, lista jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  la_presentacion uuid;
begin
  for item in select value from jsonb_array_elements(coalesce(lista, '[]'::jsonb)) loop
    la_presentacion := (item ->> 'presentacion_id')::uuid;
    if not exists (
      select 1 from public.presentaciones pre
        join public.productos p on p.categoria_id = pre.categoria_id
       where pre.id = la_presentacion and pre.activo and p.id = el_producto
    ) then
      raise exception 'Esa presentacion no es de la categoria del producto' using errcode = 'PM106';
    end if;
    perform public.menu_poner_precio(el_local, la_presentacion, el_producto,
                                     (item ->> 'monto_centavos')::bigint);
  end loop;
end
$$;

create or replace function public.menu_guardar_producto(datos jsonb, confirmar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.menu_exigir_admin();
  el_producto uuid := public.menu_escribir_producto(el_local, datos);
  pide_visible boolean := coalesce((datos ->> 'visible')::boolean, false);
  ocultados jsonb := '[]'::jsonb;
begin
  perform public.menu_escribir_precios_del_producto(el_local, el_producto, datos -> 'precios');
  if pide_visible and not public.tiene_precio(el_producto) then
    if not confirmar then
      raise exception 'El producto queda sin precio'
        using errcode = 'PM101', detail = jsonb_build_array(datos ->> 'nombre')::text;
    end if;
    ocultados := jsonb_build_array(datos ->> 'nombre');
  end if;
  update public.productos set visible = pide_visible and public.tiene_precio(el_producto)
   where id = el_producto;
  return jsonb_build_object('id', el_producto, 'ocultados', ocultados);
end
$$;

-- Solo las dos de guardar se llaman desde la aplicacion; el resto son piezas internas.
revoke all on function
  public.menu_exigir_admin(),
  public.tiene_precio(uuid),
  public.menu_validar_foto(text, uuid),
  public.menu_poner_precio(uuid, uuid, uuid, bigint),
  public.menu_ocultar_sin_precio(uuid[], boolean),
  public.menu_escribir_categoria(uuid, jsonb),
  public.menu_escribir_presentaciones(uuid, uuid, jsonb),
  public.menu_guardar_categoria(jsonb, boolean),
  public.menu_escribir_producto(uuid, jsonb),
  public.menu_escribir_precios_del_producto(uuid, uuid, jsonb),
  public.menu_guardar_producto(jsonb, boolean)
  from public, anon, authenticated;
grant execute on function
  public.menu_guardar_categoria(jsonb, boolean),
  public.menu_guardar_producto(jsonb, boolean)
  to authenticated;

-- Menu (3b de 5): mostrar u ocultar, ordenar, desactivar y reactivar categorias y productos.
-- Lo reactivado vuelve oculto y ultimo, para que el admin lo revise antes de mostrarlo.

-- Sin SQL dinamico: EXECUTE no actualiza FOUND, y cada rama queda a la vista.
create or replace function public.menu_no_encontrado()
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'No encontramos eso en el menu' using errcode = 'PM100';
end
$$;

create or replace function public.menu_cambiar_visibilidad(el_tipo text, el_id uuid, mostrar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.menu_exigir_admin();
begin
  if el_tipo = 'categoria' then
    update public.categorias set visible = mostrar
     where id = el_id and local_id = el_local and activo;
  else
    if mostrar and not public.tiene_precio(el_id) then
      raise exception 'Cargale un precio para mostrarlo' using errcode = 'PM102';
    end if;
    update public.productos set visible = mostrar
     where id = el_id and local_id = el_local and activo;
  end if;
  if not found then
    perform public.menu_no_encontrado();
  end if;
end
$$;

-- Los hermanos de una categoria son las categorias activas del local; los de un producto, los
-- productos activos de su categoria.
create or replace function public.menu_vecino(el_tipo text, el_id uuid, direccion text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  el_vecino uuid;
begin
  if el_tipo = 'categoria' then
    select v.id into el_vecino from public.categorias c
      join public.categorias v on v.local_id = c.local_id and v.activo and v.id <> c.id
     where c.id = el_id
       and case when direccion = 'arriba' then v.orden < c.orden else v.orden > c.orden end
     order by case when direccion = 'arriba' then -v.orden else v.orden end
     limit 1;
  else
    select v.id into el_vecino from public.productos p
      join public.productos v on v.categoria_id = p.categoria_id and v.activo and v.id <> p.id
     where p.id = el_id
       and case when direccion = 'arriba' then v.orden < p.orden else v.orden > p.orden end
     order by case when direccion = 'arriba' then -v.orden else v.orden end
     limit 1;
  end if;
  return el_vecino;
end
$$;

create or replace function public.menu_intercambiar_orden(el_tipo text, uno uuid, otro uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if el_tipo = 'categoria' then
    update public.categorias c set orden = o.orden
      from public.categorias o
     where (c.id, o.id) in ((uno, otro), (otro, uno));
  else
    update public.productos p set orden = o.orden
      from public.productos o
     where (p.id, o.id) in ((uno, otro), (otro, uno));
  end if;
end
$$;

create or replace function public.menu_mover(el_tipo text, el_id uuid, direccion text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.menu_exigir_admin();
  el_vecino uuid;
begin
  if not exists (select 1 from public.categorias where id = el_id and local_id = el_local and activo)
     and not exists (select 1 from public.productos where id = el_id and local_id = el_local and activo) then
    perform public.menu_no_encontrado();
  end if;
  el_vecino := public.menu_vecino(el_tipo, el_id, direccion);
  if el_vecino is not null then
    perform public.menu_intercambiar_orden(el_tipo, el_id, el_vecino);
  end if;
end
$$;

create or replace function public.menu_desactivar(el_tipo text, el_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.menu_exigir_admin();
  activos jsonb;
begin
  if el_tipo = 'categoria' then
    select coalesce(jsonb_agg(p.nombre order by p.orden, p.id), '[]'::jsonb) into activos
      from public.productos p
     -- Con el local: al admin de otro local no se le cuentan los productos de este.
     where p.categoria_id = el_id and p.local_id = el_local and p.activo;
    if jsonb_array_length(activos) > 0 then
      raise exception 'La categoria tiene productos activos'
        using errcode = 'PM103', detail = activos::text;
    end if;
    update public.categorias set activo = false, visible = false
     where id = el_id and local_id = el_local and activo;
  else
    update public.productos set activo = false, visible = false
     where id = el_id and local_id = el_local and activo;
  end if;
  if not found then
    perform public.menu_no_encontrado();
  end if;
end
$$;

create or replace function public.menu_reactivar(el_tipo text, el_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.menu_exigir_admin();
begin
  if el_tipo = 'categoria' then
    update public.categorias
       set activo = true, visible = false,
           orden = (select coalesce(max(c.orden) + 1, 0) from public.categorias c where c.local_id = el_local)
     where id = el_id and local_id = el_local and not activo;
  else
    if exists (select 1 from public.productos p join public.categorias c on c.id = p.categoria_id
                where p.id = el_id and p.local_id = el_local and not c.activo) then
      raise exception 'Reactiva primero la categoria' using errcode = 'PM104';
    end if;
    update public.productos p
       set activo = true, visible = false,
           orden = (select coalesce(max(o.orden) + 1, 0) from public.productos o where o.categoria_id = p.categoria_id)
     where p.id = el_id and p.local_id = el_local and not p.activo;
  end if;
  if not found then
    raise exception 'No encontramos eso entre lo desactivado' using errcode = 'PM100';
  end if;
end
$$;

revoke all on function
  public.menu_no_encontrado(),
  public.menu_intercambiar_orden(text, uuid, uuid),
  public.menu_vecino(text, uuid, text),
  public.menu_cambiar_visibilidad(text, uuid, boolean),
  public.menu_mover(text, uuid, text),
  public.menu_desactivar(text, uuid),
  public.menu_reactivar(text, uuid)
  from public, anon, authenticated;
grant execute on function
  public.menu_cambiar_visibilidad(text, uuid, boolean),
  public.menu_mover(text, uuid, text),
  public.menu_desactivar(text, uuid),
  public.menu_reactivar(text, uuid)
  to authenticated;

-- Menu (3c de 5): aplicar un aumento masivo. El servidor calcula los precios nuevos con la
-- misma funcion que arma la vista previa; la base comprueba que la lista sea exactamente la de
-- hoy y que nadie haya cambiado un precio en el medio. Si no, no aplica nada.

create or replace function public.menu_precios_del_alcance(el_local uuid, la_categoria uuid)
returns table (id uuid, monto_centavos bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select pr.id, pr.monto_centavos
    from public.precios pr
    join public.presentaciones pre on pre.id = pr.presentacion_id and pre.activo
    join public.categorias c on c.id = pre.categoria_id and c.activo
    left join public.productos p on p.id = pr.producto_id
   where pr.activo and pr.local_id = el_local
     and (la_categoria is null or c.id = la_categoria)
     and (pr.producto_id is null or (p.activo and p.categoria_id = pre.categoria_id))
$$;

create or replace function public.menu_aumento_vigente(el_local uuid, la_categoria uuid, recibidos jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with lista as (
    select (r ->> 'id')::uuid as id, (r ->> 'antes_centavos')::bigint as antes
      from jsonb_array_elements(coalesce(recibidos, '[]'::jsonb)) r
  ), actuales as (
    select * from public.menu_precios_del_alcance(el_local, la_categoria)
  )
  select (select count(*) from lista) = (select count(distinct id) from lista)
     and (select count(*) from lista) > 0
     and not exists (
       select 1 from actuales a full join lista l on l.id = a.id
        where a.id is null or l.id is null or a.monto_centavos <> l.antes
     )
$$;

create or replace function public.menu_aplicar_aumento(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.menu_exigir_admin();
  la_categoria uuid := nullif(datos ->> 'categoria_id', '')::uuid;
  el_aumento uuid;
begin
  if la_categoria is not null and not exists (
    select 1 from public.categorias c where c.id = la_categoria and c.local_id = el_local and c.activo
  ) then
    raise exception 'La categoria no existe o esta desactivada' using errcode = 'PM106';
  end if;
  -- Traba los precios del local: otro admin no los cambia entre la comprobacion y el cambio.
  perform 1 from public.precios pr where pr.local_id = el_local for update;
  if not public.menu_aumento_vigente(el_local, la_categoria, datos -> 'precios') then
    raise exception 'Los precios cambiaron desde la vista previa' using errcode = 'PM105';
  end if;
  insert into public.aumentos (local_id, porcentaje, redondeo_centavos, categoria_id, usuario_id)
  values (el_local, (datos ->> 'porcentaje')::integer, (datos ->> 'redondeo_centavos')::bigint,
          la_categoria, (select auth.uid()))
  returning id into el_aumento;
  update public.precios pr set monto_centavos = (r ->> 'despues_centavos')::bigint
    from jsonb_array_elements(datos -> 'precios') r
   where pr.id = (r ->> 'id')::uuid;
  return el_aumento;
end
$$;

revoke all on function
  public.menu_precios_del_alcance(uuid, uuid),
  public.menu_aumento_vigente(uuid, uuid, jsonb),
  public.menu_aplicar_aumento(jsonb)
  from public, anon, authenticated;
grant execute on function public.menu_aplicar_aumento(jsonb) to authenticated;

-- Menu (4 de 5): lo unico que lee el visitante. Corre con los permisos de su duenio para
-- saltear RLS a proposito: el filtro de lo publico esta en la definicion (visible, activo, con
-- precio y del local principal). El aviso de Supabase por una vista asi queda explicado aca.
-- No llama funciones: una funcion correria con los permisos del visitante.

create or replace view public.menu_publico
with (security_invoker = false)
as
select c.id as categoria_id,
       c.nombre as categoria,
       c.subtitulo,
       c.foto,
       c.icono,
       c.orden as orden_categoria,
       comun.lista as compartidos,
       p.id as producto_id,
       p.nombre,
       p.descripcion,
       p.etiqueta,
       p.orden,
       vigentes.lista as precios
  from public.categorias c
  join public.productos p on p.categoria_id = c.id and p.visible and p.activo
  cross join lateral (
    select coalesce(
             jsonb_agg(jsonb_build_object('presentacion', pre.nombre, 'monto_centavos', pr.monto_centavos)
                       order by pre.orden, pre.id),
             '[]'::jsonb) as lista
      from public.presentaciones pre
      join public.precios pr on pr.presentacion_id = pre.id and pr.producto_id is null and pr.activo
     where pre.categoria_id = c.id and pre.activo
  ) comun
  cross join lateral (
    select jsonb_agg(jsonb_build_object(
             'presentacion', pre.nombre,
             'monto_centavos', coalesce(propio.monto_centavos, compartido.monto_centavos),
             'compartido', propio.monto_centavos is null)
           order by pre.orden, pre.id) as lista,
           count(coalesce(propio.monto_centavos, compartido.monto_centavos)) as con_precio
      from public.presentaciones pre
      left join public.precios propio
        on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
      left join public.precios compartido
        on compartido.presentacion_id = pre.id and compartido.producto_id is null and compartido.activo
     where pre.categoria_id = c.id and pre.activo
  ) vigentes
 where c.visible and c.activo and vigentes.con_precio > 0
   -- El local principal. Con un segundo local se suma el filtro por dominio.
   and c.local_id = (select l.id from public.locales l order by l.fecha_creacion, l.id limit 1);

revoke all on table public.menu_publico from anon, authenticated;
grant select on table public.menu_publico to anon, authenticated;

-- Menu (5 de 5): carga inicial de datos, sin cambios de esquema. Ver
-- migrations/20261008120400_menu_carga_inicial.sql.

-- Menu: una presentacion que llega sin monto_compartido_centavos deja su precio compartido
-- como esta. El formulario manda solo los precios que la persona cambio: asi guardar un
-- formulario abierto antes de un aumento no lo revierte. Monto null sigue siendo "sacarlo".

create or replace function public.menu_escribir_presentaciones(
  el_local uuid, la_categoria uuid, lista jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  posicion integer := 0;
  la_presentacion uuid;
  conservadas uuid[] := '{}';
begin
  if jsonb_typeof(lista) is distinct from 'array' or jsonb_array_length(lista) = 0 then
    raise exception 'La categoria necesita al menos una presentacion' using errcode = '23514';
  end if;
  for item in select value from jsonb_array_elements(lista) loop
    la_presentacion := nullif(item ->> 'id', '')::uuid;
    if la_presentacion is null then
      insert into public.presentaciones (local_id, categoria_id, nombre, orden)
      values (el_local, la_categoria, item ->> 'nombre', posicion)
      returning id into la_presentacion;
    else
      update public.presentaciones set nombre = item ->> 'nombre', orden = posicion, activo = true
       where id = la_presentacion and categoria_id = la_categoria;
      if not found then
        raise exception 'No encontramos esa presentacion' using errcode = 'PM100';
      end if;
    end if;
    if item ? 'monto_compartido_centavos' then
      perform public.menu_poner_precio(el_local, la_presentacion, null,
                                       (item ->> 'monto_compartido_centavos')::bigint);
    end if;
    conservadas := conservadas || la_presentacion;
    posicion := posicion + 1;
  end loop;
  update public.presentaciones set activo = false
   where categoria_id = la_categoria and activo and not (id = any (conservadas));
end
$$;

revoke all on function public.menu_escribir_presentaciones(uuid, uuid, jsonb)
  from public, anon, authenticated;

-- Proveedores: a quien se le compra y como contactarlo. El admin activo los lee, carga y
-- cambia en su local; el local sale de la sesion (no se otorga la columna) y nadie borra:
-- un proveedor que no se usa mas se desactiva.

create table if not exists public.proveedores (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  nombre text not null check (char_length(nombre) between 1 and 100),
  -- Formato internacional sin el +: 549, caracteristica y numero.
  telefono text check (telefono is null or telefono ~ '^549[0-9]{10}$'),
  ubicacion text check (ubicacion is null or char_length(ubicacion) between 1 and 200),
  que_compra text check (que_compra is null or char_length(que_compra) between 1 and 200),
  observaciones text check (observaciones is null or char_length(observaciones) between 1 and 1000),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists proveedores_local_nombre on public.proveedores (local_id, nombre);

drop trigger if exists marcar_actualizacion on public.proveedores;
create trigger marcar_actualizacion before update on public.proveedores
  for each row execute function public.marcar_actualizacion();
drop trigger if exists auditar on public.proveedores;
create trigger auditar after insert or update on public.proveedores
  for each row execute function public.auditar('busqueda');

alter table public.proveedores enable row level security;

revoke all on table public.proveedores from anon, authenticated;
grant select on table public.proveedores to authenticated;
grant insert (nombre, telefono, ubicacion, que_compra, observaciones)
  on table public.proveedores to authenticated;
grant update (nombre, telefono, ubicacion, que_compra, observaciones, activo)
  on table public.proveedores to authenticated;

drop policy if exists "proveedores: el admin activo ve los de su local" on public.proveedores;
create policy "proveedores: el admin activo ve los de su local" on public.proveedores
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "proveedores: el admin activo carga en su local" on public.proveedores;
create policy "proveedores: el admin activo carga en su local" on public.proveedores
  for insert to authenticated
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "proveedores: el admin activo cambia los de su local" on public.proveedores;
create policy "proveedores: el admin activo cambia los de su local" on public.proveedores
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- Gastos: lo que sale, con sus categorias y las plantillas de los recurrentes. El admin activo
-- lee, carga y cambia lo de su local; el local sale de la sesion y nadie borra: un gasto se
-- anula con motivo. Las reglas que no se pueden saltear viven en los triggers.

do $$
begin
  create type public.medio_de_pago as enum ('efectivo_caja', 'transferencia', 'tarjeta', 'otro');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.frecuencia_de_gasto as enum ('mensual', 'bimestral', 'anual');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.categorias_de_gasto (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  nombre text not null check (char_length(nombre) between 1 and 60),
  pide_proveedor boolean not null default false,
  -- Sin clasificar: la usan los gastos que llegan de un cierre. No se elige ni se toca a mano.
  de_sistema boolean not null default false,
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create unique index if not exists categorias_de_gasto_nombre
  on public.categorias_de_gasto (local_id, lower(nombre));

create table if not exists public.gastos_recurrentes (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  categoria_id uuid not null references public.categorias_de_gasto (id),
  monto_centavos bigint not null check (monto_centavos > 0),
  descripcion text check (descripcion is null or char_length(descripcion) between 1 and 200),
  proveedor_id uuid references public.proveedores (id),
  medio_de_pago public.medio_de_pago not null,
  frecuencia public.frecuencia_de_gasto not null,
  -- Se repite cada 1, 2 o 12 meses desde aca, el mismo dia (o el ultimo del mes).
  primer_vencimiento date not null,
  activo boolean not null default true,
  creado_por uuid references public.perfiles (id) on delete set null default auth.uid(),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists gastos_recurrentes_local on public.gastos_recurrentes (local_id);

create table if not exists public.gastos (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  -- El dia en Argentina: define a que mes cuenta.
  fecha date not null,
  categoria_id uuid not null references public.categorias_de_gasto (id),
  monto_centavos bigint not null check (monto_centavos > 0),
  descripcion text check (descripcion is null or char_length(descripcion) between 1 and 200),
  proveedor_id uuid references public.proveedores (id),
  medio_de_pago public.medio_de_pago not null,
  comprobante text check (comprobante is null or char_length(comprobante) between 1 and 60),
  recurrente_id uuid references public.gastos_recurrentes (id),
  vencimiento date,
  anulado boolean not null default false,
  motivo_anulacion text check (motivo_anulacion is null or char_length(motivo_anulacion) <= 300),
  anulado_por uuid references public.perfiles (id) on delete set null,
  fecha_anulacion timestamptz,
  creado_por uuid references public.perfiles (id) on delete set null default auth.uid(),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  -- Un recurrente no se genera dos veces para el mismo vencimiento, aunque se haya anulado.
  constraint gastos_recurrente_vencimiento unique (recurrente_id, vencimiento)
);

create index if not exists gastos_local_fecha on public.gastos (local_id, fecha desc);
create index if not exists gastos_proveedor_fecha on public.gastos (proveedor_id, fecha);
create index if not exists gastos_categoria on public.gastos (categoria_id);

-- Reglas

create or replace function public.gastos_validar_categoria_y_proveedor(
  el_local uuid, la_categoria uuid, el_proveedor uuid, proveedor_anterior uuid
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.categorias_de_gasto c
                  where c.id = la_categoria and c.local_id = el_local and c.activo and not c.de_sistema) then
    raise exception 'Esa categoria no esta disponible' using errcode = 'PG201';
  end if;
  if el_proveedor is null and exists (select 1 from public.categorias_de_gasto c
                                       where c.id = la_categoria and c.pide_proveedor) then
    raise exception 'Esta categoria pide un proveedor' using errcode = 'PG202';
  end if;
  if el_proveedor is not null and el_proveedor is distinct from proveedor_anterior
     and not exists (select 1 from public.proveedores p
                      where p.id = el_proveedor and p.local_id = el_local and p.activo) then
    raise exception 'Ese proveedor no esta disponible' using errcode = 'PG203';
  end if;
end
$$;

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
  if new.anulado then
    if coalesce(trim(new.motivo_anulacion), '') = '' then
      raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
    end if;
    new.anulado_por := (select auth.uid());
    new.fecha_anulacion := now();
    return new;
  end if;
  -- Lo que genera un recurrente se copia de su plantilla, aunque la categoria ya no se use.
  if tg_op = 'INSERT' and new.recurrente_id is not null then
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

create or replace function public.reglas_de_recurrentes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.categoria_id = old.categoria_id
     and new.proveedor_id is not distinct from old.proveedor_id then
    return new;
  end if;
  perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id, new.proveedor_id,
    case when tg_op = 'UPDATE' then old.proveedor_id end);
  return new;
end
$$;

create or replace function public.reglas_de_categorias_de_gasto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.de_sistema and (new.nombre is distinct from old.nombre or new.activo is distinct from old.activo) then
    raise exception 'Sin clasificar no se cambia' using errcode = 'PG206';
  end if;
  return new;
end
$$;

-- Triggers

drop trigger if exists reglas on public.gastos;
create trigger reglas before insert or update on public.gastos
  for each row execute function public.reglas_de_gastos();
drop trigger if exists reglas on public.gastos_recurrentes;
create trigger reglas before insert or update on public.gastos_recurrentes
  for each row execute function public.reglas_de_recurrentes();
drop trigger if exists reglas on public.categorias_de_gasto;
create trigger reglas before update on public.categorias_de_gasto
  for each row execute function public.reglas_de_categorias_de_gasto();

drop trigger if exists marcar_actualizacion on public.gastos;
create trigger marcar_actualizacion before update on public.gastos
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.gastos_recurrentes;
create trigger marcar_actualizacion before update on public.gastos_recurrentes
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.categorias_de_gasto;
create trigger marcar_actualizacion before update on public.categorias_de_gasto
  for each row execute function public.marcar_actualizacion();

drop trigger if exists auditar on public.gastos;
create trigger auditar after insert or update on public.gastos
  for each row execute function public.auditar('anulado_por', 'fecha_anulacion');
drop trigger if exists auditar on public.gastos_recurrentes;
create trigger auditar after insert or update on public.gastos_recurrentes
  for each row execute function public.auditar();
drop trigger if exists auditar on public.categorias_de_gasto;
create trigger auditar after insert or update on public.categorias_de_gasto
  for each row execute function public.auditar();

revoke all on function
  public.gastos_validar_categoria_y_proveedor(uuid, uuid, uuid, uuid),
  public.reglas_de_gastos(),
  public.reglas_de_recurrentes(),
  public.reglas_de_categorias_de_gasto()
  from public, anon, authenticated;

-- Permisos

alter table public.categorias_de_gasto enable row level security;
alter table public.gastos_recurrentes enable row level security;
alter table public.gastos enable row level security;

revoke all on table public.categorias_de_gasto, public.gastos_recurrentes, public.gastos
  from anon, authenticated;
grant select on table public.categorias_de_gasto, public.gastos_recurrentes, public.gastos
  to authenticated;
grant insert (nombre, pide_proveedor) on table public.categorias_de_gasto to authenticated;
grant update (nombre, pide_proveedor, activo) on table public.categorias_de_gasto to authenticated;
grant insert (categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago, frecuencia,
              primer_vencimiento)
  on table public.gastos_recurrentes to authenticated;
grant update (categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago, frecuencia,
              primer_vencimiento, activo)
  on table public.gastos_recurrentes to authenticated;
grant insert (fecha, categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago, comprobante)
  on table public.gastos to authenticated;
grant update (fecha, categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago, comprobante,
              anulado, motivo_anulacion)
  on table public.gastos to authenticated;

drop policy if exists "categorias_de_gasto: el admin activo ve las de su local" on public.categorias_de_gasto;
create policy "categorias_de_gasto: el admin activo ve las de su local" on public.categorias_de_gasto
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "categorias_de_gasto: el admin activo carga en su local" on public.categorias_de_gasto;
create policy "categorias_de_gasto: el admin activo carga en su local" on public.categorias_de_gasto
  for insert to authenticated
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "categorias_de_gasto: el admin activo cambia las de su local" on public.categorias_de_gasto;
create policy "categorias_de_gasto: el admin activo cambia las de su local" on public.categorias_de_gasto
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "gastos_recurrentes: el admin activo ve los de su local" on public.gastos_recurrentes;
create policy "gastos_recurrentes: el admin activo ve los de su local" on public.gastos_recurrentes
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "gastos_recurrentes: el admin activo carga en su local" on public.gastos_recurrentes;
create policy "gastos_recurrentes: el admin activo carga en su local" on public.gastos_recurrentes
  for insert to authenticated
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "gastos_recurrentes: el admin activo cambia los de su local" on public.gastos_recurrentes;
create policy "gastos_recurrentes: el admin activo cambia los de su local" on public.gastos_recurrentes
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "gastos: el admin activo ve los de su local" on public.gastos;
create policy "gastos: el admin activo ve los de su local" on public.gastos
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "gastos: el admin activo carga en su local" on public.gastos;
create policy "gastos: el admin activo carga en su local" on public.gastos
  for insert to authenticated
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "gastos: el admin activo cambia los de su local" on public.gastos;
create policy "gastos: el admin activo cambia los de su local" on public.gastos
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- Las categorias de arranque, en cada local. Un local nuevo las recibe al crearse con la
-- misma consulta (cuando exista el alta de locales).
insert into public.categorias_de_gasto (local_id, nombre, pide_proveedor, de_sistema)
select l.id, c.nombre, c.pide_proveedor, c.de_sistema
  from public.locales l
 cross join (values
   ('Mercadería', true, false), ('Alquiler', false, false), ('Servicios', false, false),
   ('Sueldos', false, false), ('Impuestos', false, false), ('Mantenimiento', false, false),
   ('Otros', false, false), ('Sin clasificar', false, true)
 ) as c (nombre, pide_proveedor, de_sistema)
on conflict do nothing;

-- Generacion de los gastos recurrentes: crea los vencimientos que falten hasta una fecha. La
-- corre pg_cron todos los dias a las 3 de Argentina y el servidor al abrir Gastos, con la
-- clave secreta: es un proceso sin usuario y los gastos quedan a nombre del sistema.

create extension if not exists pg_cron;

create or replace function public.generar_gastos_recurrentes(hasta date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  creados integer;
begin
  -- Cada vencimiento sale del primero mas k periodos, no del anterior: asi el 31 de enero
  -- pasa al 28 de febrero y vuelve al 31 en marzo.
  insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion,
                             proveedor_id, medio_de_pago, recurrente_id, vencimiento, creado_por)
  select r.local_id, v.vencimiento, r.categoria_id, r.monto_centavos, r.descripcion,
         r.proveedor_id, r.medio_de_pago, r.id, v.vencimiento, null
    from public.gastos_recurrentes r
   cross join lateral (
     select (r.primer_vencimiento + make_interval(months => k * case r.frecuencia
               when 'mensual' then 1 when 'bimestral' then 2 else 12 end))::date as vencimiento
       from generate_series(0, 1200) as k
   ) v
   where r.activo and v.vencimiento <= hasta
  on conflict (recurrente_id, vencimiento) do nothing;
  get diagnostics creados = row_count;
  return creados;
end
$$;

revoke all on function public.generar_gastos_recurrentes(date) from public, anon, authenticated;
grant execute on function public.generar_gastos_recurrentes(date) to service_role;

select cron.unschedule(jobid) from cron.job where jobname = 'generar-gastos-recurrentes';
select cron.schedule(
  'generar-gastos-recurrentes',
  '0 6 * * *',
  $$select public.generar_gastos_recurrentes((now() at time zone 'America/Argentina/Buenos_Aires')::date)$$
);

-- Totales de gastos sin lo anulado: el de la lista filtrada y lo pagado a cada proveedor.
-- Son security invoker: suman solo lo que RLS deja ver a quien pregunta.

create or replace function public.gastos_total(
  desde date, hasta date, la_categoria uuid default null, el_proveedor uuid default null
)
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(g.monto_centavos), 0)::bigint
    from public.gastos g
   where not g.anulado
     and g.fecha between desde and hasta
     and (la_categoria is null or g.categoria_id = la_categoria)
     and (el_proveedor is null or g.proveedor_id = el_proveedor)
$$;

create or replace function public.gastos_pagado_por_proveedor(desde date, hasta date)
returns table (proveedor_id uuid, total_centavos bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.proveedor_id, sum(g.monto_centavos)::bigint
    from public.gastos g
   where not g.anulado and g.proveedor_id is not null and g.fecha between desde and hasta
   group by g.proveedor_id
$$;

revoke all on function public.gastos_total(date, date, uuid, uuid) from public, anon;
revoke all on function public.gastos_pagado_por_proveedor(date, date) from public, anon;
grant execute on function public.gastos_total(date, date, uuid, uuid) to authenticated;
grant execute on function public.gastos_pagado_por_proveedor(date, date) to authenticated;

-- Un recurrente reactivado genera desde el dia en que se reactivo: lo que vencio mientras
-- estaba desactivado no aparece de golpe. La fecha la pone la base, en dia de Argentina.

alter table public.gastos_recurrentes add column if not exists generar_desde date;

create or replace function public.reglas_de_recurrentes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.activo and not old.activo then
    new.generar_desde := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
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

create or replace function public.generar_gastos_recurrentes(hasta date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  creados integer;
begin
  -- Cada vencimiento sale del primero mas k periodos, no del anterior: asi el 31 de enero
  -- pasa al 28 de febrero y vuelve al 31 en marzo.
  insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion,
                             proveedor_id, medio_de_pago, recurrente_id, vencimiento, creado_por)
  select r.local_id, v.vencimiento, r.categoria_id, r.monto_centavos, r.descripcion,
         r.proveedor_id, r.medio_de_pago, r.id, v.vencimiento, null
    from public.gastos_recurrentes r
   cross join lateral (
     select (r.primer_vencimiento + make_interval(months => k * case r.frecuencia
               when 'mensual' then 1 when 'bimestral' then 2 else 12 end))::date as vencimiento
       from generate_series(0, 1200) as k
   ) v
   where r.activo and v.vencimiento <= hasta
     and (r.generar_desde is null or v.vencimiento >= r.generar_desde)
  on conflict (recurrente_id, vencimiento) do nothing;
  get diagnostics creados = row_count;
  return creados;
end
$$;

revoke all on function public.generar_gastos_recurrentes(date) from public, anon, authenticated;
grant execute on function public.generar_gastos_recurrentes(date) to service_role;

-- Cierres de caja: lo que declara Caja al final del dia, sus retiros y los gastos pagados con
-- la caja, que pasan a Gastos como "Sin clasificar". Se guarda todo junto con una funcion;
-- Caja ve solo los suyos y el admin los revisa y los anula. Lo esperado llega con Ventas.

do $$
begin
  create type public.estado_de_cierre as enum
    ('esperando_ventas', 'cierra', 'con_diferencia', 'revisado', 'anulado');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.cierres_de_caja (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  -- El dia en Argentina al que corresponde la caja.
  fecha date not null,
  cargado_por uuid not null references public.perfiles (id) default auth.uid(),
  fondo_inicial_centavos bigint not null check (fondo_inicial_centavos >= 0),
  efectivo_centavos bigint not null check (efectivo_centavos >= 0),
  credito_centavos bigint not null default 0 check (credito_centavos >= 0),
  debito_centavos bigint not null default 0 check (debito_centavos >= 0),
  qr_centavos bigint not null default 0 check (qr_centavos >= 0),
  transferencia_centavos bigint not null default 0 check (transferencia_centavos >= 0),
  queda_en_caja_centavos bigint not null check (queda_en_caja_centavos >= 0),
  comentario text check (comentario is null or char_length(comentario) <= 500),
  estado public.estado_de_cierre not null default 'esperando_ventas',
  -- Lo esperado lo completa el recalculo con las ventas del dia; hasta entonces, nulo.
  esperado_efectivo_centavos bigint,
  esperado_credito_centavos bigint,
  esperado_debito_centavos bigint,
  esperado_qr_centavos bigint,
  esperado_transferencia_centavos bigint,
  revisado boolean not null default false,
  revisado_por uuid references public.perfiles (id) on delete set null,
  fecha_revision timestamptz,
  comentario_revision text check (comentario_revision is null or char_length(comentario_revision) <= 500),
  anulado boolean not null default false,
  motivo_anulacion text check (motivo_anulacion is null or char_length(motivo_anulacion) <= 300),
  anulado_por uuid references public.perfiles (id) on delete set null,
  fecha_anulacion timestamptz,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

-- Un cierre por dia; el anulado deja libre el dia.
create unique index if not exists cierres_de_caja_un_dia
  on public.cierres_de_caja (local_id, fecha) where not anulado;
create index if not exists cierres_de_caja_local_fecha on public.cierres_de_caja (local_id, fecha desc);
create index if not exists cierres_de_caja_cargado_por on public.cierres_de_caja (cargado_por);

create table if not exists public.retiros_de_caja (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  cierre_id uuid not null references public.cierres_de_caja (id),
  monto_centavos bigint not null check (monto_centavos > 0),
  quien text not null check (char_length(quien) between 1 and 80),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists retiros_de_caja_cierre on public.retiros_de_caja (cierre_id);

create table if not exists public.configuracion_de_caja (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null unique references public.locales (id),
  tolerancia_centavos bigint not null default 50000 check (tolerancia_centavos >= 0),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

alter table public.gastos add column if not exists cierre_id uuid references public.cierres_de_caja (id);
create index if not exists gastos_cierre on public.gastos (cierre_id);

-- Quien puede cargar un cierre

create or replace function public.es_caja_activa()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol = 'caja' and activo
  )
$$;

create or replace function public.cierres_exigir_quien_carga()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para cargar cierres' using errcode = '42501';
  end if;
end
$$;

-- Guardar: el cierre, sus retiros y sus gastos, o nada

create or replace function public.cierres_insertar(el_local uuid, datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo uuid;
begin
  insert into public.cierres_de_caja (local_id, fecha, cargado_por, fondo_inicial_centavos,
    efectivo_centavos, credito_centavos, debito_centavos, qr_centavos, transferencia_centavos,
    queda_en_caja_centavos, comentario)
  values (el_local, (datos ->> 'fecha')::date, (select auth.uid()),
    (datos ->> 'fondo_inicial_centavos')::bigint, (datos ->> 'efectivo_centavos')::bigint,
    coalesce((datos ->> 'credito_centavos')::bigint, 0), coalesce((datos ->> 'debito_centavos')::bigint, 0),
    coalesce((datos ->> 'qr_centavos')::bigint, 0), coalesce((datos ->> 'transferencia_centavos')::bigint, 0),
    (datos ->> 'queda_en_caja_centavos')::bigint, nullif(trim(datos ->> 'comentario'), ''))
  returning id into nuevo;
  return nuevo;
exception
  when unique_violation then
    raise exception 'Ya hay un cierre de ese dia' using errcode = 'PC302';
end
$$;

create or replace function public.cierres_guardar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_fecha date := (datos ->> 'fecha')::date;
  nuevo uuid;
begin
  perform public.cierres_exigir_quien_carga();
  if la_fecha > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'No se carga el cierre de un dia que no llego' using errcode = 'PC301';
  end if;
  nuevo := public.cierres_insertar(el_local, datos);
  insert into public.retiros_de_caja (local_id, cierre_id, monto_centavos, quien)
  select el_local, nuevo, (r ->> 'monto_centavos')::bigint, trim(r ->> 'quien')
    from jsonb_array_elements(coalesce(datos -> 'retiros', '[]')) r;
  insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion,
                             medio_de_pago, cierre_id)
  select el_local, la_fecha, c.id, (g ->> 'monto_centavos')::bigint, trim(g ->> 'descripcion'),
         'efectivo_caja', nuevo
    from jsonb_array_elements(coalesce(datos -> 'gastos', '[]')) g
   cross join public.categorias_de_gasto c
   where c.local_id = el_local and c.de_sistema;
  return nuevo;
end
$$;

-- Lo que quedo en la caja en el ultimo cierre anterior: precarga el fondo inicial.
create or replace function public.cierres_fondo_sugerido(la_fecha date)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return (select c.queda_en_caja_centavos from public.cierres_de_caja c
           where c.local_id = public.local_del_usuario() and not c.anulado and c.fecha < la_fecha
           order by c.fecha desc limit 1);
end
$$;

-- Reglas de un cierre guardado: se revisa o se anula, nada mas

create or replace function public.reglas_de_cierres()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.anulado then
    raise exception 'Un cierre anulado no se cambia' using errcode = 'PC303';
  end if;
  if new.anulado then
    if coalesce(trim(new.motivo_anulacion), '') = '' then
      raise exception 'Escribi el motivo de la anulacion' using errcode = 'PC304';
    end if;
    new.anulado_por := (select auth.uid());
    new.fecha_anulacion := now();
    new.estado := 'anulado';
  elsif new.revisado and not old.revisado then
    new.revisado_por := (select auth.uid());
    new.fecha_revision := now();
    new.estado := 'revisado';
  end if;
  return new;
end
$$;

-- Anular un cierre anula los gastos que salieron de el.
create or replace function public.anular_gastos_del_cierre()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.anulado and not old.anulado then
    perform set_config('manteca.anulando_cierre', 'si', true);
    update public.gastos
       set anulado = true, motivo_anulacion = 'Se anulo el cierre de caja: ' || new.motivo_anulacion
     where cierre_id = new.id and not anulado;
    perform set_config('manteca.anulando_cierre', '', true);
  end if;
  return new;
end
$$;

-- Gastos: el que salio de un cierre se clasifica, pero su plata se corrige desde el cierre.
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
  if tg_op = 'UPDATE' and old.cierre_id is not null then
    if new.monto_centavos <> old.monto_centavos or new.fecha <> old.fecha
       or new.medio_de_pago <> old.medio_de_pago then
      raise exception 'El monto de un gasto de caja se corrige anulando el cierre' using errcode = 'PC305';
    end if;
    if new.anulado and coalesce(current_setting('manteca.anulando_cierre', true), '') <> 'si' then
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
  -- Lo que genera un recurrente o un cierre entra tal cual, aunque sea "Sin clasificar".
  if tg_op = 'INSERT' and (new.recurrente_id is not null or new.cierre_id is not null) then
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

-- Triggers

drop trigger if exists reglas on public.cierres_de_caja;
create trigger reglas before update on public.cierres_de_caja
  for each row execute function public.reglas_de_cierres();
drop trigger if exists anular_gastos on public.cierres_de_caja;
create trigger anular_gastos after update on public.cierres_de_caja
  for each row execute function public.anular_gastos_del_cierre();

drop trigger if exists marcar_actualizacion on public.cierres_de_caja;
create trigger marcar_actualizacion before update on public.cierres_de_caja
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.retiros_de_caja;
create trigger marcar_actualizacion before update on public.retiros_de_caja
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.configuracion_de_caja;
create trigger marcar_actualizacion before update on public.configuracion_de_caja
  for each row execute function public.marcar_actualizacion();

drop trigger if exists auditar on public.cierres_de_caja;
create trigger auditar after insert or update on public.cierres_de_caja
  for each row execute function public.auditar('anulado_por', 'fecha_anulacion', 'revisado_por', 'fecha_revision', 'estado');
drop trigger if exists auditar on public.retiros_de_caja;
create trigger auditar after insert or update on public.retiros_de_caja
  for each row execute function public.auditar();
drop trigger if exists auditar on public.configuracion_de_caja;
create trigger auditar after insert or update on public.configuracion_de_caja
  for each row execute function public.auditar();

revoke all on function
  public.cierres_exigir_quien_carga(),
  public.cierres_insertar(uuid, jsonb),
  public.reglas_de_cierres(),
  public.anular_gastos_del_cierre(),
  public.reglas_de_gastos()
  from public, anon, authenticated;
revoke all on function public.cierres_guardar(jsonb) from public, anon;
revoke all on function public.cierres_fondo_sugerido(date) from public, anon;
revoke all on function public.es_caja_activa() from public, anon;
grant execute on function public.cierres_guardar(jsonb) to authenticated;
grant execute on function public.cierres_fondo_sugerido(date) to authenticated;
grant execute on function public.es_caja_activa() to authenticated;

-- Permisos

alter table public.cierres_de_caja enable row level security;
alter table public.retiros_de_caja enable row level security;
alter table public.configuracion_de_caja enable row level security;

revoke all on table public.cierres_de_caja, public.retiros_de_caja, public.configuracion_de_caja
  from anon, authenticated;
grant select on table public.cierres_de_caja, public.retiros_de_caja, public.configuracion_de_caja
  to authenticated;
grant update (revisado, comentario_revision, anulado, motivo_anulacion)
  on table public.cierres_de_caja to authenticated;
grant update (tolerancia_centavos) on table public.configuracion_de_caja to authenticated;

-- Diferencia grande (pedido 106): desde ese monto, la diferencia de un medio se avisa aparte en Inicio.
alter table public.configuracion_de_caja
  add column if not exists diferencia_grande_centavos bigint not null default 2000000
  check (diferencia_grande_centavos > 0);
grant update (diferencia_grande_centavos) on table public.configuracion_de_caja to authenticated;

drop policy if exists "cierres_de_caja: el admin ve los de su local y caja los suyos" on public.cierres_de_caja;
create policy "cierres_de_caja: el admin ve los de su local y caja los suyos" on public.cierres_de_caja
  for select to authenticated
  using (
    ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
    or (cargado_por = (select auth.uid()) and (select public.es_caja_activa()))
  );
drop policy if exists "cierres_de_caja: el admin activo revisa y anula los de su local" on public.cierres_de_caja;
create policy "cierres_de_caja: el admin activo revisa y anula los de su local" on public.cierres_de_caja
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- Los retiros se ven si se ve su cierre.
drop policy if exists "retiros_de_caja: se ven con su cierre" on public.retiros_de_caja;
create policy "retiros_de_caja: se ven con su cierre" on public.retiros_de_caja
  for select to authenticated
  using (exists (select 1 from public.cierres_de_caja c where c.id = cierre_id));

drop policy if exists "configuracion_de_caja: el admin activo ve la de su local" on public.configuracion_de_caja;
create policy "configuracion_de_caja: el admin activo ve la de su local" on public.configuracion_de_caja
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "configuracion_de_caja: el admin activo la cambia" on public.configuracion_de_caja;
create policy "configuracion_de_caja: el admin activo la cambia" on public.configuracion_de_caja
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- La tolerancia de arranque, $500, en cada local.
insert into public.configuracion_de_caja (local_id)
select l.id from public.locales l
on conflict (local_id) do nothing;

-- Caja ve los gastos que declaro en sus propios cierres, para leer su cierre completo. No
-- ve ningun otro gasto ni puede escribir en Gastos.

drop policy if exists "gastos: caja ve los de sus cierres" on public.gastos;
create policy "gastos: caja ve los de sus cierres" on public.gastos
  for select to authenticated
  using (
    cierre_id is not null
    and (select public.es_caja_activa())
    and exists (
      select 1 from public.cierres_de_caja c
       where c.id = cierre_id and c.cargado_por = (select auth.uid())
    )
  );

-- Ventas: las cargadas a mano y, cuando se conecte Fudo, las que entren por su API, con la
-- misma forma (origen, identificador externo, estado, renglones y pagos). El admin activo las
-- lee y anula las suyas; la venta a mano se guarda con una funcion que calcula los totales.

do $$
begin
  create type public.origen_de_venta as enum ('manual', 'fudo');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.estado_de_venta as enum ('cerrada', 'cancelada', 'en_curso');
exception
  when duplicate_object then null;
end
$$;

-- Los cinco medios del cierre de caja; cada medio de Fudo se vinculara a uno de estos.
do $$
begin
  create type public.medio_de_caja as enum ('efectivo', 'credito', 'debito', 'qr', 'transferencia');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.canales_de_venta (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  nombre text not null check (char_length(nombre) between 1 and 60),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create unique index if not exists canales_de_venta_nombre
  on public.canales_de_venta (local_id, lower(nombre));

create table if not exists public.ventas (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  origen public.origen_de_venta not null default 'manual',
  -- El identificador de la venta en Fudo: traerla dos veces no la duplica.
  fudo_id text,
  -- El dia en Argentina en que se cerro la venta.
  fecha date not null,
  cerrada_en timestamptz default now(),
  estado public.estado_de_venta not null default 'cerrada',
  total_centavos bigint not null check (total_centavos >= 0),
  canal_id uuid references public.canales_de_venta (id),
  comentario text check (comentario is null or char_length(comentario) <= 500),
  anulado boolean not null default false,
  motivo_anulacion text check (motivo_anulacion is null or char_length(motivo_anulacion) <= 300),
  anulado_por uuid references public.perfiles (id) on delete set null,
  fecha_anulacion timestamptz,
  creado_por uuid references public.perfiles (id) on delete set null default auth.uid(),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  constraint ventas_fudo_id unique (local_id, fudo_id)
);

create index if not exists ventas_local_fecha on public.ventas (local_id, fecha desc);

create table if not exists public.renglones_de_venta (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  venta_id uuid not null references public.ventas (id),
  -- Nulo en una venta de Fudo cuyo producto todavia no se vinculo.
  producto_id uuid references public.productos (id),
  presentacion_id uuid references public.presentaciones (id),
  -- El nombre al momento de vender: si despues cambia, la venta no.
  descripcion text not null check (char_length(descripcion) between 1 and 200),
  cantidad numeric(12, 3) not null check (cantidad > 0),
  precio_unitario_centavos bigint not null check (precio_unitario_centavos >= 0),
  subtotal_centavos bigint not null check (subtotal_centavos >= 0),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists renglones_de_venta_venta on public.renglones_de_venta (venta_id);
create index if not exists renglones_de_venta_producto on public.renglones_de_venta (producto_id);

create table if not exists public.pagos_de_venta (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  venta_id uuid not null references public.ventas (id),
  medio public.medio_de_caja not null,
  monto_centavos bigint not null check (monto_centavos >= 0),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists pagos_de_venta_venta on public.pagos_de_venta (venta_id);

-- Guardar una venta a mano: la venta, sus renglones y su pago, o nada

create or replace function public.ventas_validar_manual(el_local uuid, datos jsonb)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para cargar ventas' using errcode = '42501';
  end if;
  if (datos ->> 'fecha')::date > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'No se carga una venta de un dia que no llego' using errcode = 'PV301';
  end if;
  if jsonb_array_length(coalesce(datos -> 'renglones', '[]')) = 0 then
    raise exception 'La venta no tiene productos' using errcode = 'PV302';
  end if;
  if not exists (select 1 from public.canales_de_venta c
                  where c.id = (datos ->> 'canal_id')::uuid and c.local_id = el_local and c.activo) then
    raise exception 'Ese canal no esta disponible' using errcode = 'PV303';
  end if;
  if exists (select 1 from jsonb_array_elements(datos -> 'renglones') r
              where not exists (
                select 1 from public.productos p
                  join public.presentaciones pr on pr.categoria_id = p.categoria_id
                 where p.id = (r ->> 'producto_id')::uuid and pr.id = (r ->> 'presentacion_id')::uuid
                   and p.local_id = el_local and p.activo and pr.activo)) then
    raise exception 'Ese producto no esta disponible' using errcode = 'PV304';
  end if;
end
$$;

create or replace function public.ventas_guardar_manual(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_total bigint;
  nueva uuid;
begin
  perform public.ventas_validar_manual(el_local, datos);
  -- Cada subtotal se redondea a centavos; el total es la suma de los subtotales.
  select coalesce(sum(round((r ->> 'cantidad')::numeric * (r ->> 'precio_unitario_centavos')::bigint)), 0)
    into el_total
    from jsonb_array_elements(datos -> 'renglones') r;
  insert into public.ventas (local_id, origen, fecha, estado, total_centavos, canal_id, comentario)
  values (el_local, 'manual', (datos ->> 'fecha')::date, 'cerrada', el_total,
          (datos ->> 'canal_id')::uuid, nullif(trim(datos ->> 'comentario'), ''))
  returning id into nueva;
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos)
  select el_local, nueva, p.id, pr.id, p.nombre || ' · ' || pr.nombre, (r ->> 'cantidad')::numeric,
         (r ->> 'precio_unitario_centavos')::bigint,
         round((r ->> 'cantidad')::numeric * (r ->> 'precio_unitario_centavos')::bigint)
    from jsonb_array_elements(datos -> 'renglones') r
    join public.productos p on p.id = (r ->> 'producto_id')::uuid
    join public.presentaciones pr on pr.id = (r ->> 'presentacion_id')::uuid;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  values (el_local, nueva, (datos ->> 'medio')::public.medio_de_caja, el_total);
  return nueva;
end
$$;

-- Totales sin lo anulado: lo cobrado y, aparte, lo cancelado. Con un medio, solo lo pagado con el.
create or replace function public.ventas_totales(
  desde date, hasta date, el_origen text default null, el_medio text default null
)
returns table (cobrado_centavos bigint, cobradas bigint, cancelado_centavos bigint, canceladas bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with del_periodo as (
    select v.estado,
           case when el_medio is null then v.total_centavos
                else (select coalesce(sum(p.monto_centavos), 0) from public.pagos_de_venta p
                       where p.venta_id = v.id and p.medio::text = el_medio) end as monto
      from public.ventas v
     where not v.anulado and v.fecha between desde and hasta
       and (el_origen is null or v.origen::text = el_origen)
       and (el_medio is null or exists (select 1 from public.pagos_de_venta p
                                         where p.venta_id = v.id and p.medio::text = el_medio))
  )
  select coalesce(sum(monto) filter (where estado = 'cerrada'), 0)::bigint,
         count(*) filter (where estado = 'cerrada'),
         coalesce(sum(monto) filter (where estado = 'cancelada'), 0)::bigint,
         count(*) filter (where estado = 'cancelada')
    from del_periodo
$$;

-- Reglas: una venta guardada solo se anula, con motivo, y si es a mano

create or replace function public.reglas_de_ventas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.anulado then
    raise exception 'Una venta anulada no se cambia' using errcode = 'PV305';
  end if;
  if new.anulado then
    if old.origen = 'fudo' then
      raise exception 'Una venta de Fudo se corrige en Fudo' using errcode = 'PV307';
    end if;
    if coalesce(trim(new.motivo_anulacion), '') = '' then
      raise exception 'Escribi el motivo de la anulacion' using errcode = 'PV306';
    end if;
    new.anulado_por := (select auth.uid());
    new.fecha_anulacion := now();
  end if;
  return new;
end
$$;

drop trigger if exists reglas on public.ventas;
create trigger reglas before update on public.ventas
  for each row execute function public.reglas_de_ventas();

drop trigger if exists marcar_actualizacion on public.ventas;
create trigger marcar_actualizacion before update on public.ventas
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.renglones_de_venta;
create trigger marcar_actualizacion before update on public.renglones_de_venta
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.pagos_de_venta;
create trigger marcar_actualizacion before update on public.pagos_de_venta
  for each row execute function public.marcar_actualizacion();
drop trigger if exists marcar_actualizacion on public.canales_de_venta;
create trigger marcar_actualizacion before update on public.canales_de_venta
  for each row execute function public.marcar_actualizacion();

drop trigger if exists auditar on public.ventas;
create trigger auditar after insert or update on public.ventas
  for each row execute function public.auditar('anulado_por', 'fecha_anulacion');
drop trigger if exists auditar on public.renglones_de_venta;
create trigger auditar after insert or update on public.renglones_de_venta
  for each row execute function public.auditar();
drop trigger if exists auditar on public.pagos_de_venta;
create trigger auditar after insert or update on public.pagos_de_venta
  for each row execute function public.auditar();
drop trigger if exists auditar on public.canales_de_venta;
create trigger auditar after insert or update on public.canales_de_venta
  for each row execute function public.auditar();

revoke all on function
  public.ventas_validar_manual(uuid, jsonb),
  public.reglas_de_ventas()
  from public, anon, authenticated;
revoke all on function public.ventas_guardar_manual(jsonb) from public, anon;
revoke all on function public.ventas_totales(date, date, text, text) from public, anon;
grant execute on function public.ventas_guardar_manual(jsonb) to authenticated;
grant execute on function public.ventas_totales(date, date, text, text) to authenticated;

-- Permisos

alter table public.canales_de_venta enable row level security;
alter table public.ventas enable row level security;
alter table public.renglones_de_venta enable row level security;
alter table public.pagos_de_venta enable row level security;

revoke all on table public.canales_de_venta, public.ventas, public.renglones_de_venta,
  public.pagos_de_venta from anon, authenticated;
grant select on table public.canales_de_venta, public.ventas, public.renglones_de_venta,
  public.pagos_de_venta to authenticated;
grant update (anulado, motivo_anulacion) on table public.ventas to authenticated;
grant insert (nombre) on table public.canales_de_venta to authenticated;
grant update (nombre, activo) on table public.canales_de_venta to authenticated;

drop policy if exists "ventas: el admin activo ve las de su local" on public.ventas;
create policy "ventas: el admin activo ve las de su local" on public.ventas
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "ventas: el admin activo anula las de su local" on public.ventas;
create policy "ventas: el admin activo anula las de su local" on public.ventas
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "renglones_de_venta: el admin activo ve los de su local" on public.renglones_de_venta;
create policy "renglones_de_venta: el admin activo ve los de su local" on public.renglones_de_venta
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "pagos_de_venta: el admin activo ve los de su local" on public.pagos_de_venta;
create policy "pagos_de_venta: el admin activo ve los de su local" on public.pagos_de_venta
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "canales_de_venta: el admin activo ve los de su local" on public.canales_de_venta;
create policy "canales_de_venta: el admin activo ve los de su local" on public.canales_de_venta
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "canales_de_venta: el admin activo carga en su local" on public.canales_de_venta;
create policy "canales_de_venta: el admin activo carga en su local" on public.canales_de_venta
  for insert to authenticated
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "canales_de_venta: el admin activo cambia los de su local" on public.canales_de_venta;
create policy "canales_de_venta: el admin activo cambia los de su local" on public.canales_de_venta
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- Los canales de arranque, en cada local.
insert into public.canales_de_venta (local_id, nombre)
select l.id, c.nombre
  from public.locales l
 cross join (values ('Cheaf'), ('Encargo'), ('Venta a comercios'), ('Otro')) as c (nombre)
on conflict do nothing;

-- Ajustes de la revision de ventas: una clave de carga hace que la misma venta mandada dos
-- veces (un toque repetido, un reintento) devuelva la ya guardada en vez de crear otra; y los
-- totales suman tambien lo anulado, para mostrar el total de lo que se esta viendo.

alter table public.ventas add column if not exists clave uuid;
create unique index if not exists ventas_clave on public.ventas (local_id, clave);

create or replace function public.ventas_guardar_manual(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_clave uuid := (datos ->> 'clave')::uuid;
  el_total bigint;
  nueva uuid;
begin
  perform public.ventas_validar_manual(el_local, datos);
  select v.id into nueva from public.ventas v where v.local_id = el_local and v.clave = la_clave;
  if nueva is not null then
    return nueva;
  end if;
  -- Cada subtotal se redondea a centavos; el total es la suma de los subtotales.
  select coalesce(sum(round((r ->> 'cantidad')::numeric * (r ->> 'precio_unitario_centavos')::bigint)), 0)
    into el_total
    from jsonb_array_elements(datos -> 'renglones') r;
  insert into public.ventas (local_id, origen, fecha, estado, total_centavos, canal_id, comentario, clave)
  values (el_local, 'manual', (datos ->> 'fecha')::date, 'cerrada', el_total,
          (datos ->> 'canal_id')::uuid, nullif(trim(datos ->> 'comentario'), ''), la_clave)
  returning id into nueva;
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos)
  select el_local, nueva, p.id, pr.id, p.nombre || ' · ' || pr.nombre, (r ->> 'cantidad')::numeric,
         (r ->> 'precio_unitario_centavos')::bigint,
         round((r ->> 'cantidad')::numeric * (r ->> 'precio_unitario_centavos')::bigint)
    from jsonb_array_elements(datos -> 'renglones') r
    join public.productos p on p.id = (r ->> 'producto_id')::uuid
    join public.presentaciones pr on pr.id = (r ->> 'presentacion_id')::uuid;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  values (el_local, nueva, (datos ->> 'medio')::public.medio_de_caja, el_total);
  return nueva;
end
$$;

-- Cambia lo que devuelve: se borra y se vuelve a crear.
drop function if exists public.ventas_totales(date, date, text, text);
create function public.ventas_totales(
  desde date, hasta date, el_origen text default null, el_medio text default null
)
returns table (
  cobrado_centavos bigint, cobradas bigint, cancelado_centavos bigint, canceladas bigint,
  anulado_centavos bigint, anuladas bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with del_periodo as (
    select v.estado, v.anulado,
           case when el_medio is null then v.total_centavos
                else (select coalesce(sum(p.monto_centavos), 0) from public.pagos_de_venta p
                       where p.venta_id = v.id and p.medio::text = el_medio) end as monto
      from public.ventas v
     where v.fecha between desde and hasta
       and (el_origen is null or v.origen::text = el_origen)
       and (el_medio is null or exists (select 1 from public.pagos_de_venta p
                                         where p.venta_id = v.id and p.medio::text = el_medio))
  )
  select coalesce(sum(monto) filter (where estado = 'cerrada' and not anulado), 0)::bigint,
         count(*) filter (where estado = 'cerrada' and not anulado),
         coalesce(sum(monto) filter (where estado = 'cancelada' and not anulado), 0)::bigint,
         count(*) filter (where estado = 'cancelada' and not anulado),
         coalesce(sum(monto) filter (where anulado), 0)::bigint,
         count(*) filter (where anulado)
    from del_periodo
$$;

revoke all on function public.ventas_totales(date, date, text, text) from public, anon;
grant execute on function public.ventas_totales(date, date, text, text) to authenticated;

-- Reportes

create or replace function public.reportes_exigir_admin()
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para ver los reportes' using errcode = '42501';
  end if;
end
$$;

create or replace function public.reporte_ventas_por_dia(desde date, hasta date)
returns table (dia date, ventas bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select v.fecha, count(*), coalesce(sum(v.total_centavos), 0)::bigint
      from public.ventas v
     where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
       and v.fecha between desde and hasta
     group by v.fecha
     order by v.fecha;
end
$$;

-- La categoria es la de hoy del producto. Un renglon sin producto (de Fudo, sin vincular)
-- queda con su descripcion y sin categoria.
-- Cada renglon de las ventas cerradas y sin anular del periodo, con lo que se cobro de el: el
-- descuento de la venta repartido en proporcion, con redondeo acumulado (pedido 109).
create or replace function public.renglones_cobrados(desde date, hasta date)
returns table (
  venta_id uuid, producto_id uuid, presentacion_id uuid, descripcion text, cantidad numeric,
  costo_unitario_centavos bigint, subtotal_centavos bigint, cobrado_centavos bigint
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
    with r as (
      select r.venta_id, r.producto_id, r.presentacion_id, r.descripcion, r.cantidad,
             r.costo_unitario_centavos costo, r.subtotal_centavos::bigint subtotal,
             v.descuento_centavos::numeric descuento,
             sum(r.subtotal_centavos) over (partition by r.venta_id)::numeric suma,
             sum(r.subtotal_centavos) over (partition by r.venta_id order by r.id
                                            rows unbounded preceding)::numeric acumulado
        from public.renglones_de_venta r
        join public.ventas v on v.id = r.venta_id
       where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
         and v.fecha between desde and hasta
    )
    select r.venta_id, r.producto_id, r.presentacion_id, r.descripcion, r.cantidad, r.costo,
           r.subtotal,
           (r.subtotal - case when r.descuento = 0 or r.suma = 0 then 0
              else round(r.acumulado * r.descuento / r.suma)
                 - round((r.acumulado - r.subtotal) * r.descuento / r.suma) end)::bigint
      from r;
end
$$;

revoke all on function public.renglones_cobrados(date, date) from public, anon;
grant execute on function public.renglones_cobrados(date, date) to authenticated;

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
    select r.producto_id, coalesce(p.nombre, r.descripcion), c.id, c.nombre,
           coalesce(pr.nombre, ''), sum(r.cantidad), sum(r.cobrado_centavos)::bigint
      from public.renglones_cobrados(desde, hasta) r
      left join public.productos p on p.id = r.producto_id
      left join public.categorias c on c.id = p.categoria_id
      left join public.presentaciones pr on pr.id = r.presentacion_id
     group by r.producto_id, coalesce(p.nombre, r.descripcion), c.id, c.nombre,
              coalesce(pr.nombre, '')
     order by 7 desc, 2, 5, 1;
end
$$;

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
    select c.id, coalesce(c.nombre, 'Sin vincular'), count(distinct r.venta_id),
           sum(r.cobrado_centavos)::bigint
      from public.renglones_cobrados(desde, hasta) r
      left join public.productos p on p.id = r.producto_id
      left join public.categorias c on c.id = p.categoria_id
     group by c.id, c.nombre
     order by 4 desc, 2, 1;
end
$$;

create or replace function public.reporte_gastos(desde date, hasta date)
returns table (dia date, categoria_id uuid, categoria text, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select g.fecha, g.categoria_id, cg.nombre, sum(g.monto_centavos)::bigint
      from public.gastos g
      join public.categorias_de_gasto cg on cg.id = g.categoria_id
     where g.local_id = public.local_del_usuario() and not g.anulado
       and g.fecha between desde and hasta
     group by g.fecha, g.categoria_id, cg.nombre
     order by g.fecha, cg.nombre, g.categoria_id;
end
$$;

revoke all on function public.reportes_exigir_admin() from public, anon;
revoke all on function public.reporte_ventas_por_dia(date, date) from public, anon;
revoke all on function public.reporte_ventas_por_producto(date, date) from public, anon;
revoke all on function public.reporte_ventas_por_categoria(date, date) from public, anon;
revoke all on function public.reporte_gastos(date, date) from public, anon;
grant execute on function public.reportes_exigir_admin() to authenticated;
grant execute on function public.reporte_ventas_por_dia(date, date) to authenticated;
grant execute on function public.reporte_ventas_por_producto(date, date) to authenticated;
grant execute on function public.reporte_ventas_por_categoria(date, date) to authenticated;
grant execute on function public.reporte_gastos(date, date) to authenticated;

-- Revision de la primera fase
alter table public.gastos add column if not exists clave uuid;
create unique index if not exists gastos_clave on public.gastos (local_id, clave);
grant insert (clave) on public.gastos to authenticated;

-- Un gasto viejo que ya tenia ese medio se puede seguir editando: solo se frena el cambio.
create or replace function public.gastos_exigir_medio(nuevo text, anterior text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if nuevo = 'efectivo_caja' and anterior is distinct from 'efectivo_caja' then
    raise exception 'El efectivo de la caja sale por el cierre del dia' using errcode = 'PG207';
  end if;
end
$$;

revoke all on function public.gastos_exigir_medio(text, text) from public, anon, authenticated;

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
  if tg_op = 'UPDATE' and old.cierre_id is not null then
    if new.monto_centavos <> old.monto_centavos or new.fecha <> old.fecha
       or new.medio_de_pago <> old.medio_de_pago then
      raise exception 'El monto de un gasto de caja se corrige anulando el cierre' using errcode = 'PC305';
    end if;
    if new.anulado and coalesce(current_setting('manteca.anulando_cierre', true), '') <> 'si' then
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
  -- Lo que genera un recurrente entra con el medio de su plantilla; despues, como cualquiera.
  if new.cierre_id is null and not (tg_op = 'INSERT' and new.recurrente_id is not null) then
    perform public.gastos_exigir_medio(new.medio_de_pago::text,
      case when tg_op = 'UPDATE' then old.medio_de_pago::text end);
  end if;
  -- Lo que genera un recurrente o un cierre entra tal cual, aunque sea "Sin clasificar".
  if tg_op = 'INSERT' and (new.recurrente_id is not null or new.cierre_id is not null) then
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

create or replace function public.reglas_de_recurrentes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.gastos_exigir_medio(new.medio_de_pago::text,
    case when tg_op = 'UPDATE' then old.medio_de_pago::text end);
  if tg_op = 'UPDATE' and new.activo and not old.activo then
    new.generar_desde := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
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

-- Para cada cierre, lo que quedo en la caja en el cierre sin anular anterior de su local. Solo
-- el admin: Caja lee sus cierres, no los de los demas.
create or replace function public.cierres_fondos_anteriores(ids uuid[])
returns table (id uuid, fondo_anterior_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para ver los cierres' using errcode = '42501';
  end if;
  return query
    select c.id,
           (select a.queda_en_caja_centavos from public.cierres_de_caja a
             where a.local_id = c.local_id and not a.anulado and a.fecha < c.fecha
             order by a.fecha desc limit 1)
      from public.cierres_de_caja c
     where c.id = any(ids);
end
$$;

revoke all on function public.cierres_fondos_anteriores(uuid[]) from public, anon;
grant execute on function public.cierres_fondos_anteriores(uuid[]) to authenticated;

-- Gastos fijos: la clave para que cargar dos veces el mismo fijo no lo duplique, el cambio de
-- fecha o de frecuencia que vale desde el proximo pago (antes volvia a cargar meses pasados) y
-- el total por tipo (lo que cargaron los fijos o lo que vino de la caja).

alter table public.gastos_recurrentes add column if not exists clave uuid unique;
grant insert (clave) on table public.gastos_recurrentes to authenticated;

create or replace function public.reglas_de_recurrentes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  -- Otra fecha u otra frecuencia arman otra serie: cuenta desde el proximo pago, y lo que ya
  -- paso no se vuelve a cargar.
  if tg_op = 'UPDATE' and (new.primer_vencimiento is distinct from old.primer_vencimiento
                           or new.frecuencia is distinct from old.frecuencia) then
    if new.primer_vencimiento <= hoy then
      raise exception 'El proximo pago tiene que ser despues de hoy' using errcode = 'PG208';
    end if;
    new.generar_desde := new.primer_vencimiento;
  end if;
  if tg_op = 'UPDATE' and new.activo and not old.activo then
    new.generar_desde := greatest(coalesce(new.generar_desde, hoy), hoy);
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

revoke all on function public.reglas_de_recurrentes() from public, anon, authenticated;

drop function if exists public.gastos_total(date, date, uuid, uuid);

create or replace function public.gastos_total(
  desde date, hasta date, la_categoria uuid default null, el_proveedor uuid default null,
  el_tipo text default null
)
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(g.monto_centavos), 0)::bigint
    from public.gastos g
   where not g.anulado
     and g.fecha between desde and hasta
     and (la_categoria is null or g.categoria_id = la_categoria)
     and (el_proveedor is null or g.proveedor_id = el_proveedor)
     and (el_tipo is null
          or (el_tipo = 'fijos' and g.recurrente_id is not null)
          or (el_tipo = 'caja' and g.cierre_id is not null))
$$;

revoke all on function public.gastos_total(date, date, uuid, uuid, text) from public, anon;
grant execute on function public.gastos_total(date, date, uuid, uuid, text) to authenticated;

-- Migracion 20261028150000_gastos_por_pagar (pedido 65).

-- Gastos por pagar: lo que se anota antes de pagarlo y lo que dejan los fijos el dia que
-- vencen. Pagar es cargar un gasto con por_pagar_id: la base copia los datos de lo por pagar
-- y no deja pagarlo dos veces. Los fijos dejan de cargar gastos pagados solos (pedido 65).

create table if not exists public.gastos_por_pagar (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  -- El dia en Argentina en que vence; puede haber pasado.
  vencimiento date not null,
  categoria_id uuid not null references public.categorias_de_gasto (id),
  monto_centavos bigint not null check (monto_centavos > 0),
  descripcion text check (descripcion is null or char_length(descripcion) between 1 and 200),
  proveedor_id uuid references public.proveedores (id),
  -- Si no se sabe al anotarlo, se elige al pagar.
  medio_de_pago public.medio_de_pago,
  comprobante text check (comprobante is null or char_length(comprobante) between 1 and 60),
  recurrente_id uuid references public.gastos_recurrentes (id),
  clave uuid,
  anulado boolean not null default false,
  motivo_anulacion text check (motivo_anulacion is null or char_length(motivo_anulacion) <= 300),
  anulado_por uuid references public.perfiles (id) on delete set null,
  fecha_anulacion timestamptz,
  creado_por uuid references public.perfiles (id) on delete set null default auth.uid(),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  -- Un fijo deja un solo por pagar por vencimiento, aunque se anule.
  constraint gastos_por_pagar_recurrente_vencimiento unique (recurrente_id, vencimiento)
);

create index if not exists gastos_por_pagar_local_vencimiento
  on public.gastos_por_pagar (local_id, vencimiento);
create unique index if not exists gastos_por_pagar_clave
  on public.gastos_por_pagar (local_id, clave);

alter table public.gastos
  add column if not exists por_pagar_id uuid references public.gastos_por_pagar (id);
-- Un solo pago vigente: anulado el pago, se puede volver a pagar.
create unique index if not exists gastos_un_pago_por_pagar
  on public.gastos (por_pagar_id) where not anulado;

-- Reglas

-- Cada vencimiento de un fijo sale del primero mas k periodos, como en la generacion.
create or replace function public.es_vencimiento_del_fijo(
  primero date, la_frecuencia public.frecuencia_de_gasto, el_dia date
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select exists (
    select 1 from generate_series(0, 1200) as k
     where (primero + make_interval(months => k * case la_frecuencia
              when 'mensual' then 1 when 'bimestral' then 2 else 12 end))::date = el_dia)
$$;

create or replace function public.reglas_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fijo public.gastos_recurrentes;
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if tg_op = 'UPDATE' then
    if old.anulado then
      raise exception 'Lo anulado no se cambia' using errcode = 'PG204';
    end if;
    if new.anulado then
      if coalesce(trim(new.motivo_anulacion), '') = '' then
        raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
      end if;
      if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
        raise exception 'Ya esta pagado: se anula el pago' using errcode = 'PG210';
      end if;
      new.anulado_por := (select auth.uid());
      new.fecha_anulacion := now();
    end if;
    return new;
  end if;
  if new.recurrente_id is null then
    if new.medio_de_pago is not null then
      perform public.gastos_exigir_medio(new.medio_de_pago::text, null);
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, null);
    return new;
  end if;
  select * into fijo from public.gastos_recurrentes r
   where r.id = new.recurrente_id and r.local_id = new.local_id;
  -- Una persona solo adelanta un proximo pago de un fijo activo; lo vencido lo crea el proceso,
  -- que corre sin usuario.
  if not found or ((select auth.uid()) is not null and not (
       fijo.activo and new.vencimiento > hoy
       and new.vencimiento >= coalesce(fijo.generar_desde, fijo.primer_vencimiento)
       and public.es_vencimiento_del_fijo(fijo.primer_vencimiento, fijo.frecuencia,
                                          new.vencimiento))) then
    raise exception 'Esa fecha no es un proximo pago del fijo' using errcode = 'PG211';
  end if;
  new.categoria_id := fijo.categoria_id;
  new.proveedor_id := fijo.proveedor_id;
  new.descripcion := fijo.descripcion;
  new.monto_centavos := fijo.monto_centavos;
  new.medio_de_pago := fijo.medio_de_pago;
  return new;
end
$$;

-- Pagar copia los datos de lo por pagar: no se pueden mandar otros.
create or replace function public.datos_del_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente public.gastos_por_pagar;
begin
  select * into pendiente from public.gastos_por_pagar p
   where p.id = new.por_pagar_id and p.local_id = new.local_id and not p.anulado;
  if not found then
    raise exception 'Eso ya no esta por pagar' using errcode = 'PG209';
  end if;
  new.categoria_id := pendiente.categoria_id;
  new.proveedor_id := pendiente.proveedor_id;
  new.descripcion := pendiente.descripcion;
  new.comprobante := pendiente.comprobante;
  new.recurrente_id := pendiente.recurrente_id;
  new.vencimiento := null;
  new.cierre_id := null;
  return new;
end
$$;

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
  if tg_op = 'UPDATE' and old.cierre_id is not null then
    if new.monto_centavos <> old.monto_centavos or new.fecha <> old.fecha
       or new.medio_de_pago <> old.medio_de_pago then
      raise exception 'El monto de un gasto de caja se corrige anulando el cierre' using errcode = 'PC305';
    end if;
    if new.anulado and coalesce(current_setting('manteca.anulando_cierre', true), '') <> 'si' then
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
  -- Lo que cargaron los fijos antes de lo por pagar entro con el medio de su plantilla; un
  -- pago, como cualquiera.
  if new.cierre_id is null
     and not (tg_op = 'INSERT' and new.recurrente_id is not null and new.por_pagar_id is null) then
    perform public.gastos_exigir_medio(new.medio_de_pago::text,
      case when tg_op = 'UPDATE' then old.medio_de_pago::text end);
  end if;
  -- Lo de un fijo, un cierre o un pago entra tal cual, aunque la categoria ya no se use.
  if tg_op = 'INSERT' and (new.recurrente_id is not null or new.cierre_id is not null
                           or new.por_pagar_id is not null) then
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

-- Lo que vence de un fijo queda por pagar. Los vencimientos que un fijo ya habia cargado
-- pagados, antes de que hubiera por pagar, no vuelven.
create or replace function public.generar_gastos_recurrentes(hasta date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  creados integer;
begin
  -- Cada vencimiento sale del primero mas k periodos, no del anterior: asi el 31 de enero
  -- pasa al 28 de febrero y vuelve al 31 en marzo.
  insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                       descripcion, proveedor_id, medio_de_pago, recurrente_id,
                                       creado_por)
  select r.local_id, v.vencimiento, r.categoria_id, r.monto_centavos, r.descripcion,
         r.proveedor_id, r.medio_de_pago, r.id, null
    from public.gastos_recurrentes r
   cross join lateral (
     select (r.primer_vencimiento + make_interval(months => k * case r.frecuencia
               when 'mensual' then 1 when 'bimestral' then 2 else 12 end))::date as vencimiento
       from generate_series(0, 1200) as k
   ) v
   where r.activo and v.vencimiento <= hasta
     and (r.generar_desde is null or v.vencimiento >= r.generar_desde)
     and not exists (select 1 from public.gastos g
                      where g.recurrente_id = r.id and g.vencimiento = v.vencimiento)
  on conflict (recurrente_id, vencimiento) do nothing;
  get diagnostics creados = row_count;
  return creados;
end
$$;

-- Lo por pagar vigente y sin pago, con los nombres que muestra la pantalla. Corre con los
-- permisos de quien consulta: RLS decide que filas ve.
create or replace function public.pagos_pendientes()
returns table (
  id uuid,
  vencimiento date,
  descripcion text,
  monto_centavos bigint,
  medio_de_pago public.medio_de_pago,
  recurrente_id uuid,
  categoria text,
  proveedor text,
  frecuencia public.frecuencia_de_gasto
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.vencimiento, p.descripcion, p.monto_centavos, p.medio_de_pago, p.recurrente_id,
         c.nombre, pr.nombre, r.frecuencia
    from public.gastos_por_pagar p
    join public.categorias_de_gasto c on c.id = p.categoria_id
    left join public.proveedores pr on pr.id = p.proveedor_id
    left join public.gastos_recurrentes r on r.id = p.recurrente_id
   where not p.anulado
     and not exists (select 1 from public.gastos g where g.por_pagar_id = p.id and not g.anulado)
   order by p.vencimiento, p.id
$$;

-- Triggers

drop trigger if exists reglas on public.gastos_por_pagar;
create trigger reglas before insert or update on public.gastos_por_pagar
  for each row execute function public.reglas_de_por_pagar();
drop trigger if exists marcar_actualizacion on public.gastos_por_pagar;
create trigger marcar_actualizacion before update on public.gastos_por_pagar
  for each row execute function public.marcar_actualizacion();
drop trigger if exists auditar on public.gastos_por_pagar;
create trigger auditar after insert or update on public.gastos_por_pagar
  for each row execute function public.auditar('anulado_por', 'fecha_anulacion');
-- Corre antes que "reglas": los triggers de un mismo momento van por orden alfabetico.
drop trigger if exists datos_del_por_pagar on public.gastos;
create trigger datos_del_por_pagar before insert on public.gastos
  for each row when (new.por_pagar_id is not null)
  execute function public.datos_del_por_pagar();

revoke all on function
  public.es_vencimiento_del_fijo(date, public.frecuencia_de_gasto, date),
  public.reglas_de_por_pagar(),
  public.datos_del_por_pagar()
  from public, anon, authenticated;
revoke all on function public.pagos_pendientes() from public, anon;
grant execute on function public.pagos_pendientes() to authenticated;

-- Permisos

alter table public.gastos_por_pagar enable row level security;

revoke all on table public.gastos_por_pagar from anon, authenticated;
grant select on table public.gastos_por_pagar to authenticated;
grant insert (vencimiento, categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago,
              comprobante, recurrente_id, clave)
  on table public.gastos_por_pagar to authenticated;
grant update (anulado, motivo_anulacion) on table public.gastos_por_pagar to authenticated;
grant insert (por_pagar_id) on table public.gastos to authenticated;

drop policy if exists "gastos_por_pagar: el admin activo ve los de su local" on public.gastos_por_pagar;
create policy "gastos_por_pagar: el admin activo ve los de su local" on public.gastos_por_pagar
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "gastos_por_pagar: el admin activo carga en su local" on public.gastos_por_pagar;
create policy "gastos_por_pagar: el admin activo carga en su local" on public.gastos_por_pagar
  for insert to authenticated
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "gastos_por_pagar: el admin activo cambia los de su local" on public.gastos_por_pagar;
create policy "gastos_por_pagar: el admin activo cambia los de su local" on public.gastos_por_pagar
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- Migracion 20261028160000_fijos_sin_efectivo_de_caja.

-- Un gasto fijo vuelve a rechazar el efectivo de la caja: la regla de la revision de la fase 1
-- se perdio al reescribir reglas_de_recurrentes en el pedido 58 (20261027210000_gastos_fijos).
-- El efectivo de la caja sale por el cierre del dia.

create or replace function public.reglas_de_recurrentes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  perform public.gastos_exigir_medio(new.medio_de_pago::text,
    case when tg_op = 'UPDATE' then old.medio_de_pago::text end);
  -- Otra fecha u otra frecuencia arman otra serie: cuenta desde el proximo pago, y lo que ya
  -- paso no se vuelve a cargar.
  if tg_op = 'UPDATE' and (new.primer_vencimiento is distinct from old.primer_vencimiento
                           or new.frecuencia is distinct from old.frecuencia) then
    if new.primer_vencimiento <= hoy then
      raise exception 'El proximo pago tiene que ser despues de hoy' using errcode = 'PG208';
    end if;
    new.generar_desde := new.primer_vencimiento;
  end if;
  if tg_op = 'UPDATE' and new.activo and not old.activo then
    new.generar_desde := greatest(coalesce(new.generar_desde, hoy), hoy);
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

revoke all on function public.reglas_de_recurrentes() from public, anon, authenticated;

-- Migracion 20261028170000_generar_por_pagar.

-- La generacion de lo que vence pasa a generar_por_pagar, que acepta un fijo: sin el, genera
-- todos, como el proceso de cada dia. Los tests generan solo el suyo: generar todos con una
-- fecha lejana llenaba de pagos falsos los fijos de la base de pruebas.

create or replace function public.generar_por_pagar(hasta date, el_fijo uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  creados integer;
begin
  -- Cada vencimiento sale del primero mas k periodos, no del anterior: asi el 31 de enero
  -- pasa al 28 de febrero y vuelve al 31 en marzo. Lo que un fijo ya habia cargado pagado,
  -- antes de que hubiera por pagar, no vuelve.
  insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                       descripcion, proveedor_id, medio_de_pago, recurrente_id,
                                       creado_por)
  select r.local_id, v.vencimiento, r.categoria_id, r.monto_centavos, r.descripcion,
         r.proveedor_id, r.medio_de_pago, r.id, null
    from public.gastos_recurrentes r
   cross join lateral (
     select (r.primer_vencimiento + make_interval(months => k * case r.frecuencia
               when 'mensual' then 1 when 'bimestral' then 2 else 12 end))::date as vencimiento
       from generate_series(0, 1200) as k
   ) v
   where r.activo and v.vencimiento <= hasta
     and (el_fijo is null or r.id = el_fijo)
     and (r.generar_desde is null or v.vencimiento >= r.generar_desde)
     and not exists (select 1 from public.gastos g
                      where g.recurrente_id = r.id and g.vencimiento = v.vencimiento)
  on conflict (recurrente_id, vencimiento) do nothing;
  get diagnostics creados = row_count;
  return creados;
end
$$;

-- La llaman el proceso de cada dia y la aplicacion al abrir Gastos: todos los fijos.
create or replace function public.generar_gastos_recurrentes(hasta date)
returns integer
language sql
security definer
set search_path = ''
as $$
  select public.generar_por_pagar(hasta, null)
$$;

revoke all on function public.generar_por_pagar(date, uuid) from public, anon, authenticated;
grant execute on function public.generar_por_pagar(date, uuid) to service_role;
revoke all on function public.generar_gastos_recurrentes(date) from public, anon, authenticated;
grant execute on function public.generar_gastos_recurrentes(date) to service_role;

-- 20261028120000_ventas_excel_de_fudo

-- Subir el Excel de Fudo: la funcion que guarda lo que dice la hoja "Medios de pago", un dia y
-- un medio por lote, como tantas ventas de origen Fudo como diga el Excel, sin productos.
-- Subir otra vez el mismo dia y medio actualiza lo que cambio y anula las que sobren, sin
-- borrar nada. Una venta de Fudo sigue sin anularse a mano; solo la subida anula las suyas.

create or replace function public.ventas_validar_excel(lotes jsonb)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para subir ventas' using errcode = '42501';
  end if;
  if jsonb_typeof(lotes) is distinct from 'array' or jsonb_array_length(lotes) not between 1 and 2000 then
    raise exception 'La subida no tiene lotes validos' using errcode = 'PV308';
  end if;
  if exists (select 1 from jsonb_array_elements(lotes) l
             where jsonb_typeof(l -> 'montos') is distinct from 'array'
                or jsonb_array_length(l -> 'montos') not between 1 and 5000
                or coalesce((l ->> 'fecha') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$', true)
                or (l ->> 'medio') is null
                or not ((l ->> 'medio') = any (enum_range(null::public.medio_de_caja)::text[]))
                or exists (select 1 from jsonb_array_elements(l -> 'montos') m
                            where jsonb_typeof(m) is distinct from 'number' or (m #>> '{}') !~ '^[0-9]+$')) then
    raise exception 'Un lote de la subida no es valido' using errcode = 'PV308';
  end if;
  if (select count(distinct (l ->> 'fecha') || '|' || (l ->> 'medio')) <> count(*)
        from jsonb_array_elements(lotes) l) then
    raise exception 'La subida repite un dia y un medio' using errcode = 'PV308';
  end if;
  if exists (select 1 from jsonb_array_elements(lotes) l
             where (l ->> 'fecha')::date > (now() at time zone 'America/Argentina/Buenos_Aires')::date) then
    raise exception 'No se carga una venta de un dia que no llego' using errcode = 'PV301';
  end if;
end
$$;

-- Un dia y un medio: devuelve cuantas ventas se crearon, se actualizaron, quedaron iguales y
-- se anularon. Las ventas del lote se emparejan con las que ya habia por orden de carga.
create or replace function public.ventas_aplicar_lote(el_local uuid, lote jsonb)
returns int[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  la_fecha date := (lote ->> 'fecha')::date;
  el_medio public.medio_de_caja := (lote ->> 'medio')::public.medio_de_caja;
  montos bigint[] := array(select (m #>> '{}')::bigint
                             from jsonb_array_elements(lote -> 'montos') with ordinality t(m, n) order by n);
  vigentes uuid[] := array(select v.id from public.ventas v
                            where v.local_id = el_local and v.origen = 'fudo' and not v.anulado
                              and v.fudo_id like 'excel:' || la_fecha || ':' || el_medio || ':%'
                            order by v.fecha_creacion, v.id);
  cantidad_vigentes int := coalesce(cardinality(vigentes), 0);
  resultado int[] := array[0, 0, 0, 0];
  i int;
  cambio int;
begin
  for i in 1..cardinality(montos) loop
    if i > cantidad_vigentes then
      perform public.ventas_crear_del_excel(el_local, la_fecha, el_medio, montos[i]);
      resultado[1] := resultado[1] + 1;
    else
      update public.ventas set total_centavos = montos[i] where id = vigentes[i] and total_centavos <> montos[i];
      get diagnostics cambio = row_count;
      update public.pagos_de_venta set monto_centavos = montos[i] where venta_id = vigentes[i] and monto_centavos <> montos[i];
      resultado[2 + (1 - cambio)] := resultado[2 + (1 - cambio)] + 1;
    end if;
  end loop;
  perform set_config('manteca.reemplazando_excel', 'si', true);
  update public.ventas
     set anulado = true, motivo_anulacion = 'Reemplazada por una nueva subida del Excel de Fudo'
   where id = any (vigentes[cardinality(montos) + 1:cantidad_vigentes]);
  get diagnostics cambio = row_count;
  perform set_config('manteca.reemplazando_excel', '', true);
  resultado[4] := cambio;
  return resultado;
end
$$;

create or replace function public.ventas_crear_del_excel(el_local uuid, la_fecha date, el_medio public.medio_de_caja, el_monto bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  nueva uuid;
begin
  -- El Excel solo trae el dia: la hora de cierre queda sin dato, no se inventa una.
  insert into public.ventas (local_id, origen, fudo_id, fecha, cerrada_en, estado, total_centavos, fecha_creacion)
  values (el_local, 'fudo', 'excel:' || la_fecha || ':' || el_medio || ':' || gen_random_uuid(), la_fecha,
          null, 'cerrada', el_monto, clock_timestamp())
  returning id into nueva;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  values (el_local, nueva, el_medio, el_monto);
end
$$;

create or replace function public.ventas_importar_excel(lotes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  lote jsonb;
  parcial int[];
  suma int[] := array[0, 0, 0, 0];
begin
  perform public.ventas_validar_excel(lotes);
  for lote in select l from jsonb_array_elements(lotes) l loop
    parcial := public.ventas_aplicar_lote(el_local, lote);
    suma := array[suma[1] + parcial[1], suma[2] + parcial[2], suma[3] + parcial[3], suma[4] + parcial[4]];
  end loop;
  return jsonb_build_object('nuevas', suma[1], 'actualizadas', suma[2], 'iguales', suma[3], 'anuladas', suma[4]);
end
$$;

-- La unica anulacion de una venta de Fudo que se permite es la de la propia subida del Excel.
create or replace function public.reglas_de_ventas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.anulado then
    raise exception 'Una venta anulada no se cambia' using errcode = 'PV305';
  end if;
  if new.anulado then
    if old.origen = 'fudo'
       and not (coalesce(current_setting('manteca.reemplazando_excel', true), '') = 'si'
                and old.fudo_id like 'excel:%') then
      raise exception 'Una venta de Fudo se corrige en Fudo' using errcode = 'PV307';
    end if;
    if coalesce(trim(new.motivo_anulacion), '') = '' then
      raise exception 'Escribi el motivo de la anulacion' using errcode = 'PV306';
    end if;
    new.anulado_por := (select auth.uid());
    new.fecha_anulacion := now();
  end if;
  return new;
end
$$;

revoke all on function
  public.ventas_validar_excel(jsonb),
  public.ventas_aplicar_lote(uuid, jsonb),
  public.ventas_crear_del_excel(uuid, date, public.medio_de_caja, bigint)
  from public, anon, authenticated;
revoke all on function public.ventas_importar_excel(jsonb) from public, anon;
grant execute on function public.ventas_importar_excel(jsonb) to authenticated;

-- 20261028130000_ventas_borrar_canal

-- Borrar un canal de venta, solo si nunca se uso (excepcion de Santiago a "nada se borra", pedido
-- 60): uno con ventas se desactiva. La baja queda en la auditoria con el canal tal como estaba,
-- y por eso la auditoria admite la accion 'baja'.

alter table public.auditoria drop constraint if exists auditoria_accion_check;
alter table public.auditoria add constraint auditoria_accion_check check (accion in (
  'alta', 'cambio', 'anulacion', 'desactivacion', 'reactivacion', 'baja',
  'reseteo_de_contrasena', 'cambio_de_contrasena'
));

create or replace function public.ventas_borrar_canal(el_canal uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_borrado public.canales_de_venta;
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para borrar canales' using errcode = '42501';
  end if;
  select * into el_borrado from public.canales_de_venta c
   where c.id = el_canal and c.local_id = el_local;
  if not found then
    raise exception 'Ese canal no esta disponible' using errcode = 'PV303';
  end if;
  if exists (select 1 from public.ventas v where v.canal_id = el_canal) then
    raise exception 'Ese canal ya tiene ventas: se desactiva, no se borra' using errcode = 'PV309';
  end if;
  delete from public.canales_de_venta where id = el_canal;
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes)
  values (el_local, (select auth.uid()), 'canales_de_venta', el_canal::text, 'baja', to_jsonb(el_borrado));
end
$$;

revoke all on function public.ventas_borrar_canal(uuid) from public, anon;
grant execute on function public.ventas_borrar_canal(uuid) to authenticated;

-- 20261028140000_cierres_fecha_del_fondo

-- Dice de que dia es el cierre del que sale el fondo sugerido (el ultimo sin anular antes de la
-- fecha), para avisar en la carga cuando no es el de ayer. Solo lee: no cambia datos.
create or replace function public.cierres_fecha_del_fondo(la_fecha date)
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return (select c.fecha from public.cierres_de_caja c
           where c.local_id = public.local_del_usuario() and not c.anulado and c.fecha < la_fecha
           order by c.fecha desc limit 1);
end
$$;

revoke all on function public.cierres_fecha_del_fondo(date) from public, anon;
grant execute on function public.cierres_fecha_del_fondo(date) to authenticated;

-- 20261028190000_cierres_rediseno

-- Cierres de caja rediseñados (pedido 66): lo esperado se calcula al mostrar con las ventas del
-- dia, asi que se sacan el estado y los esperados guardados y todo lo de revisar. El cierre se
-- puede editar con cierres_editar.

alter table public.cierres_de_caja
  drop column if exists estado,
  drop column if exists esperado_efectivo_centavos,
  drop column if exists esperado_credito_centavos,
  drop column if exists esperado_debito_centavos,
  drop column if exists esperado_qr_centavos,
  drop column if exists esperado_transferencia_centavos,
  drop column if exists revisado,
  drop column if exists revisado_por,
  drop column if exists fecha_revision,
  drop column if exists comentario_revision;

drop type if exists public.estado_de_cierre;

-- Un cierre guardado solo se anula (con motivo); editar pasa por cierres_editar.
create or replace function public.reglas_de_cierres()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.anulado then
    raise exception 'Un cierre anulado no se cambia' using errcode = 'PC303';
  end if;
  if new.anulado then
    if coalesce(trim(new.motivo_anulacion), '') = '' then
      raise exception 'Escribi el motivo de la anulacion' using errcode = 'PC304';
    end if;
    new.anulado_por := (select auth.uid());
    new.fecha_anulacion := now();
  end if;
  return new;
end
$$;

drop trigger if exists auditar on public.cierres_de_caja;
create trigger auditar after insert or update on public.cierres_de_caja
  for each row execute function public.auditar('anulado_por', 'fecha_anulacion');

revoke update on table public.cierres_de_caja from authenticated;
grant update (anulado, motivo_anulacion) on table public.cierres_de_caja to authenticated;

-- Los cierres del rango con lo declarado y lo vendido ese dia por medio: la cuenta la hace
-- resultadoDelCierre. Caja recibe solo los suyos y no necesita leer las ventas.
create or replace function public.cierres_con_resultado(desde date, hasta date, persona uuid default null)
returns table (
  id uuid, fecha date, cargado_por uuid, persona_nombre text, anulado boolean,
  motivo_anulacion text, comentario text,
  fondo_inicial_centavos bigint, efectivo_centavos bigint, credito_centavos bigint,
  debito_centavos bigint, qr_centavos bigint, transferencia_centavos bigint,
  queda_en_caja_centavos bigint, retiros_centavos bigint, gastos_centavos bigint,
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
  select c.id, c.fecha, c.cargado_por, p.nombre, c.anulado, c.motivo_anulacion, c.comentario,
    c.fondo_inicial_centavos, c.efectivo_centavos, c.credito_centavos, c.debito_centavos,
    c.qr_centavos, c.transferencia_centavos, c.queda_en_caja_centavos,
    coalesce((select sum(r.monto_centavos) from public.retiros_de_caja r where r.cierre_id = c.id), 0)::bigint,
    coalesce((select sum(g.monto_centavos) from public.gastos g where g.cierre_id = c.id and not g.anulado), 0)::bigint,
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
     where ve.local_id = c.local_id and ve.fecha = c.fecha and ve.estado = 'cerrada' and not ve.anulado
  ) v on true
  where c.fecha between desde and hasta
    and (persona is null or c.cargado_por = persona)
    and ((public.es_admin_activo() and c.local_id = public.local_del_usuario())
         or (c.cargado_por = (select auth.uid()) and public.es_caja_activa()))
  order by c.fecha desc, c.fecha_creacion desc;
end
$$;

-- Editar un cierre: cambia lo declarado y reemplaza sus retiros y sus gastos de caja. Los
-- gastos viejos se anulan con motivo (un gasto de caja no se edita suelto) y los retiros viejos
-- quedan dichos en la auditoria del cierre.
create or replace function public.cierres_editar(el_id uuid, datos jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_cierre public.cierres_de_caja;
  retiros_viejos jsonb;
  retiros_nuevos jsonb := coalesce(datos -> 'retiros', '[]');
begin
  perform public.cierres_exigir_quien_carga();
  select * into el_cierre from public.cierres_de_caja where id = el_id;
  if not found or not ((public.es_admin_activo() and el_cierre.local_id = public.local_del_usuario())
                       or (el_cierre.cargado_por = (select auth.uid()) and public.es_caja_activa())) then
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
  select coalesce(jsonb_agg(jsonb_build_object('monto_centavos', monto_centavos, 'quien', quien)), '[]')
    into retiros_viejos from public.retiros_de_caja where cierre_id = el_id;
  delete from public.retiros_de_caja where cierre_id = el_id;
  insert into public.retiros_de_caja (local_id, cierre_id, monto_centavos, quien)
  select el_cierre.local_id, el_id, (r ->> 'monto_centavos')::bigint, trim(r ->> 'quien')
    from jsonb_array_elements(retiros_nuevos) r;
  if retiros_viejos is distinct from retiros_nuevos then
    insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues)
    values (el_cierre.local_id, (select auth.uid()), 'cierres_de_caja', el_id::text, 'cambio',
            jsonb_build_object('retiros', retiros_viejos), jsonb_build_object('retiros', retiros_nuevos));
  end if;
  perform set_config('manteca.anulando_cierre', 'si', true);
  update public.gastos set anulado = true, motivo_anulacion = 'Se edito el cierre de caja'
   where cierre_id = el_id and not anulado;
  perform set_config('manteca.anulando_cierre', '', true);
  insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion, medio_de_pago, cierre_id)
  select el_cierre.local_id, el_cierre.fecha, c.id, (g ->> 'monto_centavos')::bigint, trim(g ->> 'descripcion'),
         'efectivo_caja', el_id
    from jsonb_array_elements(coalesce(datos -> 'gastos', '[]')) g
   cross join public.categorias_de_gasto c
   where c.local_id = el_cierre.local_id and c.de_sistema;
end
$$;

revoke all on function public.cierres_con_resultado(date, date, uuid) from public, anon;
revoke all on function public.cierres_editar(uuid, jsonb) from public, anon;
grant execute on function public.cierres_con_resultado(date, date, uuid) to authenticated;
grant execute on function public.cierres_editar(uuid, jsonb) to authenticated;

-- 20261028200000_gastos_efectivo_y_cheque

-- Dos medios de pago mas para un gasto: efectivo (el que no sale de la caja) y cheque.
alter type public.medio_de_pago add value if not exists 'efectivo';
alter type public.medio_de_pago add value if not exists 'cheque';

-- 20261105120000_excel_de_fudo_en_el_sistema
-- El Excel de Fudo en el sistema (pedido 84): cada cierre dice si su dia ya tiene ventas de
-- Fudo cargadas, se lee hasta que dia las hay y cuanto se vendio sin detalle de productos, y la
-- subida del Excel deja un solo registro de auditoria con su resumen en vez de uno por venta.

-- Un dia tiene ventas cargadas si hay alguna venta de Fudo sin anular de ese dia o posterior:
-- con el Excel o con la API, lo que falta es siempre lo ultimo.
drop function if exists public.cierres_con_resultado(date, date, uuid);
create function public.cierres_con_resultado(desde date, hasta date, persona uuid default null)
returns table (
  id uuid, fecha date, cargado_por uuid, persona_nombre text, anulado boolean,
  motivo_anulacion text, comentario text,
  fondo_inicial_centavos bigint, efectivo_centavos bigint, credito_centavos bigint,
  debito_centavos bigint, qr_centavos bigint, transferencia_centavos bigint,
  queda_en_caja_centavos bigint, retiros_centavos bigint, gastos_centavos bigint,
  ventas_efectivo_centavos bigint, ventas_credito_centavos bigint, ventas_debito_centavos bigint,
  ventas_qr_centavos bigint, ventas_transferencia_centavos bigint, tolerancia_centavos bigint,
  ventas_cargadas boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return query
  select c.id, c.fecha, c.cargado_por, p.nombre, c.anulado, c.motivo_anulacion, c.comentario,
    c.fondo_inicial_centavos, c.efectivo_centavos, c.credito_centavos, c.debito_centavos,
    c.qr_centavos, c.transferencia_centavos, c.queda_en_caja_centavos,
    coalesce((select sum(r.monto_centavos) from public.retiros_de_caja r where r.cierre_id = c.id), 0)::bigint,
    coalesce((select sum(g.monto_centavos) from public.gastos g where g.cierre_id = c.id and not g.anulado), 0)::bigint,
    coalesce(v.efectivo, 0)::bigint, coalesce(v.credito, 0)::bigint, coalesce(v.debito, 0)::bigint,
    coalesce(v.qr, 0)::bigint, coalesce(v.transferencia, 0)::bigint,
    coalesce((select k.tolerancia_centavos from public.configuracion_de_caja k where k.local_id = c.local_id), 50000),
    exists (select 1 from public.ventas f
             where f.local_id = c.local_id and f.origen = 'fudo' and not f.anulado and f.fecha >= c.fecha)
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
     where ve.local_id = c.local_id and ve.fecha = c.fecha and ve.estado = 'cerrada' and not ve.anulado
  ) v on true
  where c.fecha between desde and hasta
    and (persona is null or c.cargado_por = persona)
    and ((public.es_admin_activo() and c.local_id = public.local_del_usuario())
         or (c.cargado_por = (select auth.uid()) and public.es_caja_activa()))
  order by c.fecha desc, c.fecha_creacion desc;
end
$$;

create or replace function public.ventas_fudo_cargadas_hasta()
returns date
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  perform public.reportes_exigir_admin();
  return (select max(v.fecha) from public.ventas v
           where v.local_id = public.local_del_usuario() and v.origen = 'fudo' and not v.anulado);
end
$$;

-- Lo vendido sin renglones (el Excel de Fudo no trae productos): con esto los reportes por
-- producto y por categoria cierran con el total del periodo.
create or replace function public.reporte_ventas_sin_detalle(desde date, hasta date)
returns table (ventas bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select count(*), coalesce(sum(v.total_centavos), 0)::bigint
      from public.ventas v
     where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
       and v.fecha between desde and hasta
       and not exists (select 1 from public.renglones_de_venta r where r.venta_id = v.id);
end
$$;

alter table public.auditoria drop constraint if exists auditoria_accion_check;
alter table public.auditoria add constraint auditoria_accion_check check (accion in (
  'alta', 'cambio', 'anulacion', 'desactivacion', 'reactivacion', 'baja',
  'reseteo_de_contrasena', 'cambio_de_contrasena', 'importacion'
));

-- Durante la subida del Excel las ventas y sus pagos no se auditan una por una: la subida deja
-- su propio registro con el resumen.
create or replace function public.auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ignoradas text[] := array_append(tg_argv, 'fecha_actualizacion');
  fila jsonb := to_jsonb(new);
  autor uuid := coalesce(
    (select auth.uid()),
    nullif(current_setting('manteca.usuario', true), '')::uuid
  );
  antes jsonb;
  despues jsonb;
  accion text;
begin
  if coalesce(current_setting('manteca.importando_excel', true), '') = 'si'
     and tg_table_name in ('ventas', 'pagos_de_venta') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    despues := fila - ignoradas;
    accion := 'alta';
  else
    select jsonb_object_agg(n.key, o.value), jsonb_object_agg(n.key, n.value)
      into antes, despues
      from jsonb_each(fila) n
      join jsonb_each(to_jsonb(old)) o on o.key = n.key
     where n.value is distinct from o.value
       and not (n.key = any (ignoradas));
    if antes is null then
      return new;
    end if;
    accion := case
      when despues ? 'anulado' and (despues ->> 'anulado')::boolean then 'anulacion'
      when despues ? 'activo' and not (despues ->> 'activo')::boolean then 'desactivacion'
      when despues ? 'activo' then 'reactivacion'
      else 'cambio'
    end;
  end if;
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues, motivo)
  values (
    coalesce(fila ->> 'local_id', case when tg_table_name = 'locales' then fila ->> 'id' end)::uuid,
    autor,
    tg_table_name,
    fila ->> 'id',
    accion,
    antes,
    despues,
    case when accion = 'anulacion' then fila ->> 'motivo_anulacion' end
  );
  return new;
end
$$;

create or replace function public.ventas_auditar_subida(el_local uuid, lotes jsonb, suma int[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  desde date := (select min((l ->> 'fecha')::date) from jsonb_array_elements(lotes) l);
  hasta date := (select max((l ->> 'fecha')::date) from jsonb_array_elements(lotes) l);
begin
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, despues)
  values (el_local, (select auth.uid()), 'ventas', 'excel:' || desde || ':' || hasta, 'importacion',
    jsonb_build_object(
      'desde', desde, 'hasta', hasta,
      'dias', (select count(distinct l ->> 'fecha') from jsonb_array_elements(lotes) l),
      'nuevas', suma[1], 'actualizadas', suma[2], 'iguales', suma[3], 'anuladas', suma[4],
      'total_centavos', (select coalesce(sum((m #>> '{}')::bigint), 0)
                           from jsonb_array_elements(lotes) l, jsonb_array_elements(l -> 'montos') m)));
end
$$;

create or replace function public.ventas_importar_excel(lotes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  lote jsonb;
  parcial int[];
  suma int[] := array[0, 0, 0, 0];
begin
  perform public.ventas_validar_excel(lotes);
  perform set_config('manteca.importando_excel', 'si', true);
  for lote in select l from jsonb_array_elements(lotes) l loop
    parcial := public.ventas_aplicar_lote(el_local, lote);
    suma := array[suma[1] + parcial[1], suma[2] + parcial[2], suma[3] + parcial[3], suma[4] + parcial[4]];
  end loop;
  perform set_config('manteca.importando_excel', '', true);
  perform public.ventas_auditar_subida(el_local, lotes, suma);
  return jsonb_build_object('nuevas', suma[1], 'actualizadas', suma[2], 'iguales', suma[3], 'anuladas', suma[4]);
end
$$;

revoke all on function public.cierres_con_resultado(date, date, uuid) from public, anon;
grant execute on function public.cierres_con_resultado(date, date, uuid) to authenticated;
revoke all on function public.ventas_fudo_cargadas_hasta() from public, anon;
grant execute on function public.ventas_fudo_cargadas_hasta() to authenticated;
revoke all on function public.reporte_ventas_sin_detalle(date, date) from public, anon;
grant execute on function public.reporte_ventas_sin_detalle(date, date) to authenticated;
revoke all on function public.ventas_auditar_subida(uuid, jsonb, int[]) from public, anon, authenticated;

-- Caja y avisos (pedido 85): Caja deja de editar su cierre (lo corrige el admin) y el admin puede
-- marcar un dia sin cierre como que el local no abrio, para que deje de figurar pendiente.
-- No borra ni reescribe datos.

-- Editar un cierre pasa a ser solo del admin activo del local del cierre: Caja podia acomodar
-- lo declarado despues de ver la diferencia.
create or replace function public.cierres_editar(el_id uuid, datos jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_cierre public.cierres_de_caja;
  retiros_viejos jsonb;
  retiros_nuevos jsonb := coalesce(datos -> 'retiros', '[]');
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
  select coalesce(jsonb_agg(jsonb_build_object('monto_centavos', monto_centavos, 'quien', quien)), '[]')
    into retiros_viejos from public.retiros_de_caja where cierre_id = el_id;
  delete from public.retiros_de_caja where cierre_id = el_id;
  insert into public.retiros_de_caja (local_id, cierre_id, monto_centavos, quien)
  select el_cierre.local_id, el_id, (r ->> 'monto_centavos')::bigint, trim(r ->> 'quien')
    from jsonb_array_elements(retiros_nuevos) r;
  if retiros_viejos is distinct from retiros_nuevos then
    insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues)
    values (el_cierre.local_id, (select auth.uid()), 'cierres_de_caja', el_id::text, 'cambio',
            jsonb_build_object('retiros', retiros_viejos), jsonb_build_object('retiros', retiros_nuevos));
  end if;
  perform set_config('manteca.anulando_cierre', 'si', true);
  update public.gastos set anulado = true, motivo_anulacion = 'Se edito el cierre de caja'
   where cierre_id = el_id and not anulado;
  perform set_config('manteca.anulando_cierre', '', true);
  insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion, medio_de_pago, cierre_id)
  select el_cierre.local_id, el_cierre.fecha, c.id, (g ->> 'monto_centavos')::bigint, trim(g ->> 'descripcion'),
         'efectivo_caja', el_id
    from jsonb_array_elements(coalesce(datos -> 'gastos', '[]')) g
   cross join public.categorias_de_gasto c
   where c.local_id = el_cierre.local_id and c.de_sistema;
end
$$;

-- Los dias que el local no abrio: sin esta marca, un dia sin cierre queda pendiente para siempre.
-- No se borra: se desactiva, y volver a marcar lo reactiva.
create table if not exists public.dias_sin_abrir (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  -- El dia en Argentina en que el local no abrio.
  fecha date not null,
  activo boolean not null default true,
  marcado_por uuid not null default auth.uid() references public.perfiles (id),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  -- Una marca por dia y por local; su indice sirve tambien para buscar por local y fecha.
  unique (local_id, fecha)
);

drop trigger if exists marcar_actualizacion on public.dias_sin_abrir;
create trigger marcar_actualizacion before update on public.dias_sin_abrir
  for each row execute function public.marcar_actualizacion();

drop trigger if exists auditar on public.dias_sin_abrir;
create trigger auditar after insert or update on public.dias_sin_abrir
  for each row execute function public.auditar();

-- Se lee con la sesion del admin y se escribe solo con cierres_marcar_sin_abrir.
alter table public.dias_sin_abrir enable row level security;
revoke all on table public.dias_sin_abrir from anon, authenticated;
grant select on table public.dias_sin_abrir to authenticated;

drop policy if exists "dias sin abrir: el admin activo ve los de su local" on public.dias_sin_abrir;
create policy "dias sin abrir: el admin activo ve los de su local" on public.dias_sin_abrir
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- Marca un dia como que el local no abrio, o deshace la marca. Solo el admin activo, en su local.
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

-- Si se carga el cierre de un dia marcado, el local abrio: la marca se desactiva sola.
create or replace function public.cierres_desmarcar_sin_abrir()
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

drop trigger if exists desmarcar_sin_abrir on public.cierres_de_caja;
create trigger desmarcar_sin_abrir after insert on public.cierres_de_caja
  for each row execute function public.cierres_desmarcar_sin_abrir();

-- Lo mismo al entrar una venta: el local abrio, la marca se desactiva sola.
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
revoke all on function public.cierres_marcar_sin_abrir(date, boolean) from public, anon;
grant execute on function public.cierres_marcar_sin_abrir(date, boolean) to authenticated;
revoke all on function public.cierres_desmarcar_sin_abrir() from public, anon, authenticated;

-- Pedido 89: Manteca deja Fudo y vende en el mostrador. Una venta puede venir del mostrador.
-- Va en su propia migracion: un valor nuevo de un enum no se usa en la transaccion que lo agrega.
alter type public.origen_de_venta add value if not exists 'mostrador';

-- Pedido 89: vender en el mostrador, sin Fudo. Caja y el admin guardan cada venta al cobrar, con
-- los precios del menu que calcula la base; lo esperado de la caja suma solo lo cobrado en la
-- caja del local; Local es el tipo de venta del mostrador; y salen la subida del Excel de Fudo y
-- la espera de los cierres.

-- 1. Si la venta se cobro en la caja del local. Las que ya estaban contaban en lo esperado y
--    siguen contando; nadie inserta directo, asi que el valor por defecto solo lo usan las
--    siembras de prueba. Las funciones de guardar lo dicen siempre.
alter table public.ventas add column if not exists en_la_caja boolean not null default true;

-- 2. Local: el tipo de venta del mostrador, uno por local y del sistema.
alter table public.canales_de_venta
  add column if not exists de_sistema boolean not null default false;

insert into public.canales_de_venta (local_id, nombre, activo, de_sistema)
select l.id, 'Local', true, true from public.locales l
on conflict (local_id, lower(nombre)) do update set de_sistema = true, activo = true;

create or replace function public.crear_tipo_de_venta_local()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.canales_de_venta (local_id, nombre, activo, de_sistema)
  values (new.id, 'Local', true, true)
  on conflict (local_id, lower(nombre)) do update set de_sistema = true, activo = true;
  return new;
end
$$;

drop trigger if exists tipo_de_venta_local on public.locales;
create trigger tipo_de_venta_local after insert on public.locales
  for each row execute function public.crear_tipo_de_venta_local();

-- Local no se renombra ni se desactiva: el mostrador vende siempre con ese tipo.
create or replace function public.reglas_de_canales()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.de_sistema
     and (new.nombre is distinct from old.nombre or not new.activo or not new.de_sistema) then
    raise exception 'Local es el tipo de venta del mostrador' using errcode = 'PV312';
  end if;
  return new;
end
$$;

drop trigger if exists reglas on public.canales_de_venta;
create trigger reglas before update on public.canales_de_venta
  for each row execute function public.reglas_de_canales();

create or replace function public.ventas_borrar_canal(el_canal uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_borrado public.canales_de_venta;
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para borrar canales' using errcode = '42501';
  end if;
  select * into el_borrado from public.canales_de_venta c
   where c.id = el_canal and c.local_id = el_local;
  if not found then
    raise exception 'Ese canal no esta disponible' using errcode = 'PV303';
  end if;
  if el_borrado.de_sistema then
    raise exception 'Local es el tipo de venta del mostrador' using errcode = 'PV312';
  end if;
  if exists (select 1 from public.ventas v where v.canal_id = el_canal) then
    raise exception 'Ese canal ya tiene ventas: se desactiva, no se borra' using errcode = 'PV309';
  end if;
  delete from public.canales_de_venta where id = el_canal;
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes)
  values (el_local, (select auth.uid()), 'canales_de_venta', el_canal::text, 'baja', to_jsonb(el_borrado));
end
$$;

-- 3. Lo que se vende en el mostrador: cada producto activo, en cada forma de venta activa de su
--    categoria, con el precio que rige (el propio o el de la categoria). Se muestre o no en la
--    carta. Lo leen Caja y el admin; Caja no ve las tablas del menu.
create or replace function public.catalogo_para_vender()
returns table (
  categoria_id uuid, categoria text, producto_id uuid, producto text,
  presentacion_id uuid, presentacion text, precio_centavos bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para vender' using errcode = '42501';
  end if;
  return query
  select c.id, c.nombre, p.id, p.nombre, pre.id, pre.nombre,
         coalesce(propio.monto_centavos, comun.monto_centavos)
    from public.categorias c
    join public.productos p on p.categoria_id = c.id and p.activo
    join public.presentaciones pre on pre.categoria_id = c.id and pre.activo
    left join public.precios propio
      on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
    left join public.precios comun
      on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
   where c.local_id = public.local_del_usuario() and c.activo
     and coalesce(propio.monto_centavos, comun.monto_centavos) is not null
   order by c.orden, c.id, p.orden, p.id, pre.orden, pre.id;
end
$$;

-- 4. Guardar una venta del mostrador. La base vuelve a calcular cada precio con el menu: si el
--    que vio quien vende ya no es el que rige, la venta no se guarda.
create or replace function public.ventas_renglones_del_mostrador(el_local uuid, datos jsonb)
returns table (
  producto_id uuid, presentacion_id uuid, descripcion text, cantidad numeric,
  precio_centavos bigint, mandado_centavos bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, pre.id, p.nombre || ' · ' || pre.nombre, (r ->> 'cantidad')::numeric,
         coalesce(propio.monto_centavos, comun.monto_centavos), (r ->> 'precio_centavos')::bigint
    from jsonb_array_elements(datos -> 'renglones') r
    join public.productos p
      on p.id = (r ->> 'producto_id')::uuid and p.local_id = el_local and p.activo
    join public.categorias c on c.id = p.categoria_id and c.activo
    join public.presentaciones pre
      on pre.id = (r ->> 'presentacion_id')::uuid and pre.categoria_id = p.categoria_id and pre.activo
    left join public.precios propio
      on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
    left join public.precios comun
      on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
   where coalesce(propio.monto_centavos, comun.monto_centavos) is not null
$$;

-- Uno o dos medios distintos, de los cinco del cierre, cada uno de mas de $0, que suman el total.
create or replace function public.ventas_validar_pagos_del_mostrador(datos jsonb, el_total bigint)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  pagos jsonb := coalesce(datos -> 'pagos', '[]');
begin
  if jsonb_array_length(pagos) not between 1 and 2
     or (select count(distinct p ->> 'medio') from jsonb_array_elements(pagos) p)
        <> jsonb_array_length(pagos)
     or exists (select 1 from jsonb_array_elements(pagos) p
                 where not coalesce((p ->> 'medio') = any (enum_range(null::public.medio_de_caja)::text[]), false)
                    or coalesce((p ->> 'monto_centavos')::bigint, 0) <= 0)
     or (select sum((p ->> 'monto_centavos')::bigint) from jsonb_array_elements(pagos) p)
        <> el_total then
    raise exception 'Los pagos no suman el total' using errcode = 'PV311';
  end if;
end
$$;

-- Devuelve el total de la venta, calculado con los precios del menu.
create or replace function public.ventas_validar_mostrador(el_local uuid, datos jsonb)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  renglones jsonb := coalesce(datos -> 'renglones', '[]');
  cambiado text;
  el_total bigint;
begin
  if jsonb_array_length(renglones) = 0 then
    raise exception 'La venta no tiene productos' using errcode = 'PV302';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) r
              where (r ->> 'cantidad')::numeric < 1
                 or (r ->> 'cantidad')::numeric <> trunc((r ->> 'cantidad')::numeric)) then
    raise exception 'La cantidad es un entero desde 1' using errcode = 'PV313';
  end if;
  if (select count(*) from public.ventas_renglones_del_mostrador(el_local, datos))
     <> jsonb_array_length(renglones) then
    raise exception 'Ese producto no esta disponible' using errcode = 'PV304';
  end if;
  select r.descripcion into cambiado from public.ventas_renglones_del_mostrador(el_local, datos) r
   where r.precio_centavos <> r.mandado_centavos limit 1;
  if cambiado is not null then
    raise exception 'Cambio el precio de %', cambiado using errcode = 'PV310';
  end if;
  select sum(r.cantidad * r.precio_centavos)::bigint into el_total
    from public.ventas_renglones_del_mostrador(el_local, datos) r;
  perform public.ventas_validar_pagos_del_mostrador(datos, el_total);
  return el_total;
end
$$;

create or replace function public.ventas_guardar_mostrador(datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_clave uuid := (datos ->> 'clave')::uuid;
  el_total bigint;
  nueva uuid;
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para vender' using errcode = '42501';
  end if;
  -- La misma clave otra vez (un toque repetido, un reintento sin conexion): la que ya estaba.
  select v.id, v.total_centavos into nueva, el_total
    from public.ventas v where v.local_id = el_local and v.clave = la_clave;
  if nueva is not null then
    return jsonb_build_object('id', nueva, 'total_centavos', el_total);
  end if;
  el_total := public.ventas_validar_mostrador(el_local, datos);
  insert into public.ventas (local_id, origen, fecha, estado, total_centavos, canal_id, clave, en_la_caja)
  values (el_local, 'mostrador', (now() at time zone 'America/Argentina/Buenos_Aires')::date,
          'cerrada', el_total,
          (select c.id from public.canales_de_venta c where c.local_id = el_local and c.de_sistema),
          la_clave, true)
  returning id into nueva;
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos)
  select el_local, nueva, r.producto_id, r.presentacion_id, r.descripcion, r.cantidad,
         r.precio_centavos, (r.cantidad * r.precio_centavos)::bigint
    from public.ventas_renglones_del_mostrador(el_local, datos) r;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  select el_local, nueva, (p ->> 'medio')::public.medio_de_caja, (p ->> 'monto_centavos')::bigint
    from jsonb_array_elements(datos -> 'pagos') p;
  return jsonb_build_object('id', nueva, 'total_centavos', el_total);
end
$$;

-- 5. La venta a mano dice si se cobro en la caja del local; sin decirlo, no.
create or replace function public.ventas_guardar_manual(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_clave uuid := (datos ->> 'clave')::uuid;
  el_total bigint;
  nueva uuid;
begin
  perform public.ventas_validar_manual(el_local, datos);
  select v.id into nueva from public.ventas v where v.local_id = el_local and v.clave = la_clave;
  if nueva is not null then
    return nueva;
  end if;
  -- Cada subtotal se redondea a centavos; el total es la suma de los subtotales.
  select coalesce(sum(round((r ->> 'cantidad')::numeric * (r ->> 'precio_unitario_centavos')::bigint)), 0)
    into el_total
    from jsonb_array_elements(datos -> 'renglones') r;
  insert into public.ventas (local_id, origen, fecha, estado, total_centavos, canal_id, comentario, clave,
                             en_la_caja)
  values (el_local, 'manual', (datos ->> 'fecha')::date, 'cerrada', el_total,
          (datos ->> 'canal_id')::uuid, nullif(trim(datos ->> 'comentario'), ''), la_clave,
          coalesce((datos ->> 'en_la_caja')::boolean, false))
  returning id into nueva;
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos)
  select el_local, nueva, p.id, pr.id, p.nombre || ' · ' || pr.nombre, (r ->> 'cantidad')::numeric,
         (r ->> 'precio_unitario_centavos')::bigint,
         round((r ->> 'cantidad')::numeric * (r ->> 'precio_unitario_centavos')::bigint)
    from jsonb_array_elements(datos -> 'renglones') r
    join public.productos p on p.id = (r ->> 'producto_id')::uuid
    join public.presentaciones pr on pr.id = (r ->> 'presentacion_id')::uuid;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  values (el_local, nueva, (datos ->> 'medio')::public.medio_de_caja, el_total);
  return nueva;
end
$$;

-- 6. Lo esperado de la caja suma solo lo cobrado en la caja del local, y ningun cierre espera
--    las ventas: se cargan al cobrar. Cambia lo que devuelve: se borra y se vuelve a crear.
drop function if exists public.cierres_con_resultado(date, date, uuid);
create function public.cierres_con_resultado(desde date, hasta date, persona uuid default null)
returns table (
  id uuid, fecha date, cargado_por uuid, persona_nombre text, anulado boolean,
  motivo_anulacion text, comentario text,
  fondo_inicial_centavos bigint, efectivo_centavos bigint, credito_centavos bigint,
  debito_centavos bigint, qr_centavos bigint, transferencia_centavos bigint,
  queda_en_caja_centavos bigint, retiros_centavos bigint, gastos_centavos bigint,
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
  select c.id, c.fecha, c.cargado_por, p.nombre, c.anulado, c.motivo_anulacion, c.comentario,
    c.fondo_inicial_centavos, c.efectivo_centavos, c.credito_centavos, c.debito_centavos,
    c.qr_centavos, c.transferencia_centavos, c.queda_en_caja_centavos,
    coalesce((select sum(r.monto_centavos) from public.retiros_de_caja r where r.cierre_id = c.id), 0)::bigint,
    coalesce((select sum(g.monto_centavos) from public.gastos g where g.cierre_id = c.id and not g.anulado), 0)::bigint,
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
     where ve.local_id = c.local_id and ve.fecha = c.fecha and ve.estado = 'cerrada'
       and not ve.anulado and ve.en_la_caja
  ) v on true
  where c.fecha between desde and hasta
    and (persona is null or c.cargado_por = persona)
    and ((public.es_admin_activo() and c.local_id = public.local_del_usuario())
         or (c.cargado_por = (select auth.uid()) and public.es_caja_activa()))
  order by c.fecha desc, c.fecha_creacion desc;
end
$$;

-- 7. Sin Fudo: la subida del Excel, hasta cuando hay ventas y lo vendido sin detalle.
drop function if exists public.ventas_importar_excel(jsonb);
drop function if exists public.ventas_auditar_subida(uuid, jsonb, int[]);
drop function if exists public.ventas_aplicar_lote(uuid, jsonb);
drop function if exists public.ventas_crear_del_excel(uuid, date, public.medio_de_caja, bigint);
drop function if exists public.ventas_validar_excel(jsonb);
drop function if exists public.ventas_fudo_cargadas_hasta();
drop function if exists public.reporte_ventas_sin_detalle(date, date);

-- Permisos
revoke all on function
  public.crear_tipo_de_venta_local(),
  public.reglas_de_canales(),
  public.ventas_renglones_del_mostrador(uuid, jsonb),
  public.ventas_validar_pagos_del_mostrador(jsonb, bigint),
  public.ventas_validar_mostrador(uuid, jsonb)
  from public, anon, authenticated;
revoke all on function public.catalogo_para_vender() from public, anon;
revoke all on function public.ventas_guardar_mostrador(jsonb) from public, anon;
revoke all on function public.cierres_con_resultado(date, date, uuid) from public, anon;
grant execute on function public.catalogo_para_vender() to authenticated;
grant execute on function public.ventas_guardar_mostrador(jsonb) to authenticated;
grant execute on function public.cierres_con_resultado(date, date, uuid) to authenticated;

-- Pedido 90: ventas por tipo de venta. El reporte suma cada tipo, y los totales de la lista de
-- Ventas siguen tambien al filtro por tipo.

-- Lo cerrado y sin anular del periodo, por tipo; las ventas viejas de Fudo no tienen tipo.
create or replace function public.reporte_ventas_por_tipo(desde date, hasta date)
returns table (canal_id uuid, tipo text, ventas bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select c.id, coalesce(c.nombre, 'Sin tipo'), count(*)::bigint, sum(v.total_centavos)::bigint
      from public.ventas v
      left join public.canales_de_venta c on c.id = v.canal_id
     where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
       and v.fecha between desde and hasta
     group by c.id, c.nombre
     order by 4 desc, 2, 1;
end
$$;

-- Los totales de la lista suman tambien un tipo. Cambian los parametros: se borra y se vuelve a
-- crear.
drop function if exists public.ventas_totales(date, date, text, text);
create function public.ventas_totales(
  desde date, hasta date, el_origen text default null, el_medio text default null,
  el_canal uuid default null
)
returns table (
  cobrado_centavos bigint, cobradas bigint, cancelado_centavos bigint, canceladas bigint,
  anulado_centavos bigint, anuladas bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with del_periodo as (
    select v.estado, v.anulado,
           case when el_medio is null then v.total_centavos
                else (select coalesce(sum(p.monto_centavos), 0) from public.pagos_de_venta p
                       where p.venta_id = v.id and p.medio::text = el_medio) end as monto
      from public.ventas v
     where v.fecha between desde and hasta
       and (el_origen is null or v.origen::text = el_origen)
       and (el_canal is null or v.canal_id = el_canal)
       and (el_medio is null or exists (select 1 from public.pagos_de_venta p
                                         where p.venta_id = v.id and p.medio::text = el_medio))
  )
  select coalesce(sum(monto) filter (where estado = 'cerrada' and not anulado), 0)::bigint,
         count(*) filter (where estado = 'cerrada' and not anulado),
         coalesce(sum(monto) filter (where estado = 'cancelada' and not anulado), 0)::bigint,
         count(*) filter (where estado = 'cancelada' and not anulado),
         coalesce(sum(monto) filter (where anulado), 0)::bigint,
         count(*) filter (where anulado)
    from del_periodo
$$;

revoke all on function public.reporte_ventas_por_tipo(date, date) from public, anon;
revoke all on function public.ventas_totales(date, date, text, text, uuid) from public, anon;
grant execute on function public.reporte_ventas_por_tipo(date, date) to authenticated;
grant execute on function public.ventas_totales(date, date, text, text, uuid) to authenticated;

-- 20261119130000_cierres_por_turno

-- Cierres por turno (pedido 98): dos cierres por dia, Mediodia (1) y Noche (2). Cada venta guarda
-- su turno al cobrarse y cada cierre compara lo contado con lo cobrado en su turno. Lo que ya
-- existe queda como Noche: un dia viejo sigue cerrando igual. La traba a la hora del cierre va
-- en la migracion siguiente.

-- 1. El turno de cada venta y de cada cierre, y las horas de cierre de cada turno.
alter table public.ventas
  add column if not exists turno smallint not null default 2 check (turno in (1, 2));
alter table public.cierres_de_caja
  add column if not exists turno smallint not null default 2 check (turno in (1, 2));
alter table public.configuracion_de_caja
  add column if not exists hora_cierre_mediodia time not null default '16:00',
  add column if not exists hora_cierre_noche time not null default '23:00';
alter table public.configuracion_de_caja drop constraint if exists configuracion_de_caja_horas;
alter table public.configuracion_de_caja
  add constraint configuracion_de_caja_horas check (hora_cierre_mediodia < hora_cierre_noche);

-- 2. Un cierre sin anular por turno, en lugar de uno por dia.
drop index if exists public.cierres_de_caja_un_dia;
create unique index if not exists cierres_de_caja_un_turno
  on public.cierres_de_caja (local_id, fecha, turno) where not anulado;

-- 3. El turno al que va una venta del mostrador: el Mediodia, hasta que tenga cierre.
create or replace function public.caja_turno_de_la_venta(el_local uuid, la_fecha date)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select case when exists (
    select 1 from public.cierres_de_caja c
     where c.local_id = el_local and c.fecha = la_fecha and c.turno = 1 and not c.anulado
  ) then 2 else 1 end::smallint;
$$;

create or replace function public.ventas_guardar_mostrador(datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_clave uuid := (datos ->> 'clave')::uuid;
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  el_total bigint;
  nueva uuid;
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para vender' using errcode = '42501';
  end if;
  -- La misma clave otra vez (un toque repetido, un reintento sin conexion): la que ya estaba.
  select v.id, v.total_centavos into nueva, el_total
    from public.ventas v where v.local_id = el_local and v.clave = la_clave;
  if nueva is not null then
    return jsonb_build_object('id', nueva, 'total_centavos', el_total);
  end if;
  el_total := public.ventas_validar_mostrador(el_local, datos);
  insert into public.ventas (local_id, origen, fecha, estado, total_centavos, canal_id, clave,
                             en_la_caja, turno)
  values (el_local, 'mostrador', hoy, 'cerrada', el_total,
          (select c.id from public.canales_de_venta c where c.local_id = el_local and c.de_sistema),
          la_clave, true, public.caja_turno_de_la_venta(el_local, hoy))
  returning id into nueva;
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos)
  select el_local, nueva, r.producto_id, r.presentacion_id, r.descripcion, r.cantidad,
         r.precio_centavos, (r.cantidad * r.precio_centavos)::bigint
    from public.ventas_renglones_del_mostrador(el_local, datos) r;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  select el_local, nueva, (p ->> 'medio')::public.medio_de_caja, (p ->> 'monto_centavos')::bigint
    from jsonb_array_elements(datos -> 'pagos') p;
  return jsonb_build_object('id', nueva, 'total_centavos', el_total);
end
$$;

-- 4. La venta a mano guarda el turno que se eligio; sin elegirlo, la Noche.
create or replace function public.ventas_guardar_manual(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_clave uuid := (datos ->> 'clave')::uuid;
  el_total bigint;
  nueva uuid;
begin
  perform public.ventas_validar_manual(el_local, datos);
  select v.id into nueva from public.ventas v where v.local_id = el_local and v.clave = la_clave;
  if nueva is not null then
    return nueva;
  end if;
  -- Cada subtotal se redondea a centavos; el total es la suma de los subtotales.
  select coalesce(sum(round((r ->> 'cantidad')::numeric * (r ->> 'precio_unitario_centavos')::bigint)), 0)
    into el_total
    from jsonb_array_elements(datos -> 'renglones') r;
  insert into public.ventas (local_id, origen, fecha, estado, total_centavos, canal_id, comentario, clave,
                             en_la_caja, turno)
  values (el_local, 'manual', (datos ->> 'fecha')::date, 'cerrada', el_total,
          (datos ->> 'canal_id')::uuid, nullif(trim(datos ->> 'comentario'), ''), la_clave,
          coalesce((datos ->> 'en_la_caja')::boolean, false),
          coalesce((datos ->> 'turno')::smallint, 2))
  returning id into nueva;
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos)
  select el_local, nueva, p.id, pr.id, p.nombre || ' · ' || pr.nombre, (r ->> 'cantidad')::numeric,
         (r ->> 'precio_unitario_centavos')::bigint,
         round((r ->> 'cantidad')::numeric * (r ->> 'precio_unitario_centavos')::bigint)
    from jsonb_array_elements(datos -> 'renglones') r
    join public.productos p on p.id = (r ->> 'producto_id')::uuid
    join public.presentaciones pr on pr.id = (r ->> 'presentacion_id')::uuid;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  values (el_local, nueva, (datos ->> 'medio')::public.medio_de_caja, el_total);
  return nueva;
end
$$;

-- 5. Guardar el cierre de un turno. La Noche de hoy espera al Mediodia si el Mediodia vendio.
create or replace function public.cierres_insertar(el_local uuid, datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo uuid;
begin
  insert into public.cierres_de_caja (local_id, fecha, turno, cargado_por, fondo_inicial_centavos,
    efectivo_centavos, credito_centavos, debito_centavos, qr_centavos, transferencia_centavos,
    queda_en_caja_centavos, comentario)
  values (el_local, (datos ->> 'fecha')::date, coalesce((datos ->> 'turno')::smallint, 2),
    (select auth.uid()),
    (datos ->> 'fondo_inicial_centavos')::bigint, (datos ->> 'efectivo_centavos')::bigint,
    coalesce((datos ->> 'credito_centavos')::bigint, 0), coalesce((datos ->> 'debito_centavos')::bigint, 0),
    coalesce((datos ->> 'qr_centavos')::bigint, 0), coalesce((datos ->> 'transferencia_centavos')::bigint, 0),
    (datos ->> 'queda_en_caja_centavos')::bigint, nullif(trim(datos ->> 'comentario'), ''))
  returning id into nuevo;
  return nuevo;
exception
  when unique_violation then
    raise exception 'Ya hay un cierre de ese turno' using errcode = 'PC302';
end
$$;

create or replace function public.caja_mediodia_sin_cerrar(el_local uuid, la_fecha date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ventas v
     where v.local_id = el_local and v.fecha = la_fecha and v.turno = 1 and v.en_la_caja
       and v.estado = 'cerrada' and not v.anulado
  ) and not exists (
    select 1 from public.cierres_de_caja c
     where c.local_id = el_local and c.fecha = la_fecha and c.turno = 1 and not c.anulado
  );
$$;

create or replace function public.cierres_guardar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_fecha date := (datos ->> 'fecha')::date;
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  nuevo uuid;
begin
  perform public.cierres_exigir_quien_carga();
  if la_fecha > hoy then
    raise exception 'No se carga el cierre de un dia que no llego' using errcode = 'PC301';
  end if;
  if la_fecha = hoy and coalesce((datos ->> 'turno')::smallint, 2) = 2
     and public.caja_mediodia_sin_cerrar(el_local, hoy) then
    raise exception 'Primero va el cierre del mediodia' using errcode = 'PC309';
  end if;
  nuevo := public.cierres_insertar(el_local, datos);
  insert into public.retiros_de_caja (local_id, cierre_id, monto_centavos, quien)
  select el_local, nuevo, (r ->> 'monto_centavos')::bigint, trim(r ->> 'quien')
    from jsonb_array_elements(coalesce(datos -> 'retiros', '[]')) r;
  insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion,
                             medio_de_pago, cierre_id)
  select el_local, la_fecha, c.id, (g ->> 'monto_centavos')::bigint, trim(g ->> 'descripcion'),
         'efectivo_caja', nuevo
    from jsonb_array_elements(coalesce(datos -> 'gastos', '[]')) g
   cross join public.categorias_de_gasto c
   where c.local_id = el_local and c.de_sistema;
  return nuevo;
end
$$;

-- 6. El fondo sale del cierre anterior contando el turno: la Noche, del Mediodia del mismo dia.
drop function if exists public.cierres_fondo_sugerido(date);
create or replace function public.cierres_fondo_sugerido(la_fecha date, el_turno smallint default 2)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return (select c.queda_en_caja_centavos from public.cierres_de_caja c
           where c.local_id = public.local_del_usuario() and not c.anulado
             and (c.fecha, c.turno) < (la_fecha, el_turno)
           order by c.fecha desc, c.turno desc limit 1);
end
$$;

drop function if exists public.cierres_fecha_del_fondo(date);
create or replace function public.cierres_fecha_del_fondo(la_fecha date, el_turno smallint default 2)
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return (select c.fecha from public.cierres_de_caja c
           where c.local_id = public.local_del_usuario() and not c.anulado
             and (c.fecha, c.turno) < (la_fecha, el_turno)
           order by c.fecha desc, c.turno desc limit 1);
end
$$;

create or replace function public.cierres_fondos_anteriores(ids uuid[])
returns table (id uuid, fondo_anterior_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para ver los cierres' using errcode = '42501';
  end if;
  return query
    select c.id,
           (select a.queda_en_caja_centavos from public.cierres_de_caja a
             where a.local_id = c.local_id and not a.anulado and (a.fecha, a.turno) < (c.fecha, c.turno)
             order by a.fecha desc, a.turno desc limit 1)
      from public.cierres_de_caja c
     where c.id = any(ids);
end
$$;

-- 7. Lo esperado de cada cierre: lo cobrado en la caja en su fecha y en su turno. Cambia lo que
--    devuelve (suma el turno): se borra y se vuelve a crear.
drop function if exists public.cierres_con_resultado(date, date, uuid);
create function public.cierres_con_resultado(desde date, hasta date, persona uuid default null)
returns table (
  id uuid, fecha date, turno smallint, cargado_por uuid, persona_nombre text, anulado boolean,
  motivo_anulacion text, comentario text,
  fondo_inicial_centavos bigint, efectivo_centavos bigint, credito_centavos bigint,
  debito_centavos bigint, qr_centavos bigint, transferencia_centavos bigint,
  queda_en_caja_centavos bigint, retiros_centavos bigint, gastos_centavos bigint,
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

-- Permisos
revoke all on function
  public.caja_turno_de_la_venta(uuid, date),
  public.caja_mediodia_sin_cerrar(uuid, date)
  from public, anon, authenticated;
revoke all on function public.cierres_fondo_sugerido(date, smallint) from public, anon;
revoke all on function public.cierres_fecha_del_fondo(date, smallint) from public, anon;
revoke all on function public.cierres_con_resultado(date, date, uuid) from public, anon;
grant execute on function public.cierres_fondo_sugerido(date, smallint) to authenticated;
grant execute on function public.cierres_fecha_del_fondo(date, smallint) to authenticated;
grant execute on function public.cierres_con_resultado(date, date, uuid) to authenticated;

-- 20261119130100_traba_del_cierre

-- La traba a la hora del cierre (pedido 98): pasada la hora de un turno con ventas y sin cierre,
-- o con la caja de ayer sin cerrar, el mostrador no vende hasta cargar el cierre o postergarlo 10
-- minutos. Despues del cierre de la noche no se vende hasta el dia siguiente. Suma los turnos
-- pendientes para el control y deja que el admin cambie las horas de cierre.

-- 1. Cada postergacion es una fila: no se cambia ni se borra.
create table if not exists public.postergaciones_de_cierre (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  fecha date not null,
  turno smallint not null check (turno in (1, 2)),
  postergado_por uuid not null references public.perfiles (id) default auth.uid(),
  desde timestamptz not null,
  hasta timestamptz not null check (hasta > desde),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);
create index if not exists postergaciones_de_cierre_turno
  on public.postergaciones_de_cierre (local_id, fecha, turno, hasta desc);

drop trigger if exists auditar on public.postergaciones_de_cierre;
create trigger auditar after insert on public.postergaciones_de_cierre
  for each row execute function public.auditar();

alter table public.postergaciones_de_cierre enable row level security;
revoke all on table public.postergaciones_de_cierre from anon, authenticated;
grant select on table public.postergaciones_de_cierre to authenticated;

drop policy if exists "postergaciones: el admin activo ve las de su local" on public.postergaciones_de_cierre;
create policy "postergaciones: el admin activo ve las de su local" on public.postergaciones_de_cierre
  for select to authenticated
  using (public.es_admin_activo() and local_id = public.local_del_usuario());

drop policy if exists "postergaciones: caja activa ve las suyas" on public.postergaciones_de_cierre;
create policy "postergaciones: caja activa ve las suyas" on public.postergaciones_de_cierre
  for select to authenticated
  using (public.es_caja_activa() and postergado_por = (select auth.uid()));

-- 2. Lo que se pregunta de un turno.
create or replace function public.caja_turno_con_ventas(el_local uuid, la_fecha date, el_turno smallint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ventas v
     where v.local_id = el_local and v.fecha = la_fecha and v.turno = el_turno and v.en_la_caja
       and v.estado = 'cerrada' and not v.anulado
  );
$$;

create or replace function public.caja_turno_con_cierre(el_local uuid, la_fecha date, el_turno smallint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.cierres_de_caja c
     where c.local_id = el_local and c.fecha = la_fecha and c.turno = el_turno and not c.anulado
  );
$$;

create or replace function public.caja_dia_sin_abrir(el_local uuid, la_fecha date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.dias_sin_abrir d
     where d.local_id = el_local and d.fecha = la_fecha and d.activo
  );
$$;

create or replace function public.caja_hora_del_turno(el_local uuid, el_turno smallint)
returns time
language sql
stable
security definer
set search_path = ''
as $$
  select case when el_turno = 1 then k.hora_cierre_mediodia else k.hora_cierre_noche end
    from public.configuracion_de_caja k where k.local_id = el_local;
$$;

-- El turno de ayer que traba hoy: el ultimo con ventas, si no tiene cierre y ayer abrio.
create or replace function public.caja_turno_de_ayer_sin_cerrar(el_local uuid, ayer date)
returns smallint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  el_turno smallint;
begin
  if public.caja_dia_sin_abrir(el_local, ayer) then
    return null;
  end if;
  el_turno := case when public.caja_turno_con_ventas(el_local, ayer, 2::smallint) then 2
                   when public.caja_turno_con_ventas(el_local, ayer, 1::smallint) then 1 end;
  if el_turno is null or public.caja_turno_con_cierre(el_local, ayer, el_turno) then
    return null;
  end if;
  return el_turno;
end
$$;

-- 3. El estado del mostrador en un momento: a que turno va una venta y si esta trabado. Sin
--    montos: Caja lo lee y no ve lo vendido.
create or replace function public.caja_estado_del_turno(momento timestamptz)
returns table (
  fecha date, turno smallint, trabado boolean, motivo text, fecha_trabada date,
  turno_trabado smallint, postergado_hasta timestamptz, proxima_hora timestamptz,
  hora_de_corte time
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  zona constant text := 'America/Argentina/Buenos_Aires';
  el_local uuid := public.local_del_usuario();
  hoy date := (momento at time zone zona)::date;
  ahora time := (momento at time zone zona)::time;
  el_turno smallint;
  la_hora time;
  de_ayer smallint;
  el_motivo text;
  la_fecha date;
  el_trabado smallint;
  hasta timestamptz;
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para vender' using errcode = '42501';
  end if;
  el_turno := case
    when public.caja_turno_con_cierre(el_local, hoy, 1::smallint) then 2
    when ahora >= public.caja_hora_del_turno(el_local, 1::smallint)
         and not public.caja_turno_con_ventas(el_local, hoy, 1::smallint) then 2
    else 1 end;
  la_hora := public.caja_hora_del_turno(el_local, el_turno);
  de_ayer := public.caja_turno_de_ayer_sin_cerrar(el_local, hoy - 1);
  if de_ayer is not null then
    el_motivo := 'ayer'; la_fecha := hoy - 1; el_trabado := de_ayer;
  elsif public.caja_turno_con_cierre(el_local, hoy, 2::smallint) then
    el_motivo := 'cerrada'; la_fecha := hoy; el_trabado := 2;
  elsif ahora >= la_hora and public.caja_turno_con_ventas(el_local, hoy, el_turno) then
    el_motivo := 'hora'; la_fecha := hoy; el_trabado := el_turno;
  end if;
  select max(p.hasta) into hasta from public.postergaciones_de_cierre p
   where p.local_id = el_local and p.fecha = la_fecha and p.turno = el_trabado and p.hasta > momento;
  return query select hoy, el_turno,
    el_motivo is not null and (el_motivo = 'cerrada' or hasta is null),
    el_motivo, la_fecha, el_trabado, hasta,
    case when ahora < la_hora then (hoy + la_hora) at time zone zona end,
    la_hora;
end
$$;

create or replace function public.caja_estado_del_mostrador()
returns table (
  fecha date, turno smallint, trabado boolean, motivo text, fecha_trabada date,
  turno_trabado smallint, postergado_hasta timestamptz, proxima_hora timestamptz,
  hora_de_corte time
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.caja_estado_del_turno(now());
$$;

-- 4. Postergar 10 minutos desde ahora, sin pasar del fin del dia.
create or replace function public.caja_postergar_cierre()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  zona constant text := 'America/Argentina/Buenos_Aires';
  e record;
  fin_del_dia timestamptz;
  el_hasta timestamptz;
begin
  select * into e from public.caja_estado_del_turno(now());
  if e.motivo is null or e.motivo = 'cerrada' then
    raise exception 'No hay ningun cierre para postergar' using errcode = 'PC310';
  end if;
  fin_del_dia := ((e.fecha + 1)::timestamp at time zone zona) - interval '1 second';
  el_hasta := least(now() + interval '10 minutes', fin_del_dia);
  insert into public.postergaciones_de_cierre (local_id, fecha, turno, desde, hasta)
  values (public.local_del_usuario(), e.fecha_trabada, e.turno_trabado, now(), el_hasta);
  return el_hasta;
end
$$;

-- 5. El mostrador vende solo sin traba, y la venta va al turno del estado.
create or replace function public.ventas_guardar_mostrador(datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_clave uuid := (datos ->> 'clave')::uuid;
  e record;
  el_total bigint;
  nueva uuid;
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para vender' using errcode = '42501';
  end if;
  -- La misma clave otra vez (un toque repetido, un reintento sin conexion): la que ya estaba.
  select v.id, v.total_centavos into nueva, el_total
    from public.ventas v where v.local_id = el_local and v.clave = la_clave;
  if nueva is not null then
    return jsonb_build_object('id', nueva, 'total_centavos', el_total);
  end if;
  select * into e from public.caja_estado_del_turno(now());
  if e.motivo = 'cerrada' then
    raise exception 'La caja de hoy ya cerro' using errcode = 'PV315';
  elsif e.trabado then
    raise exception 'Es hora del cierre de caja' using errcode = 'PV314';
  end if;
  el_total := public.ventas_validar_mostrador(el_local, datos);
  insert into public.ventas (local_id, origen, fecha, estado, total_centavos, canal_id, clave,
                             en_la_caja, turno)
  values (el_local, 'mostrador', e.fecha, 'cerrada', el_total,
          (select c.id from public.canales_de_venta c where c.local_id = el_local and c.de_sistema),
          la_clave, true, e.turno)
  returning id into nueva;
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos)
  select el_local, nueva, r.producto_id, r.presentacion_id, r.descripcion, r.cantidad,
         r.precio_centavos, (r.cantidad * r.precio_centavos)::bigint
    from public.ventas_renglones_del_mostrador(el_local, datos) r;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  select el_local, nueva, (p ->> 'medio')::public.medio_de_caja, (p ->> 'monto_centavos')::bigint
    from jsonb_array_elements(datos -> 'pagos') p;
  return jsonb_build_object('id', nueva, 'total_centavos', el_total);
end
$$;

-- 6. Los turnos pendientes: con ventas en la caja, sin cierre, de un dia que abrio y con la
--    hora ya pasada. Solo el admin.
create or replace function public.cierres_turnos_pendientes(desde date, hasta date,
                                                            momento timestamptz default now())
returns table (fecha date, turno smallint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  zona constant text := 'America/Argentina/Buenos_Aires';
  el_local uuid := public.local_del_usuario();
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para ver los cierres' using errcode = '42501';
  end if;
  return query
  select distinct v.fecha, v.turno
    from public.ventas v
   where v.local_id = el_local and v.fecha between desde and hasta and v.en_la_caja
     and v.estado = 'cerrada' and not v.anulado
     and not public.caja_turno_con_cierre(el_local, v.fecha, v.turno)
     and not public.caja_dia_sin_abrir(el_local, v.fecha)
     and (v.fecha + public.caja_hora_del_turno(el_local, v.turno)) at time zone zona <= momento
   order by v.fecha desc, v.turno desc;
end
$$;

-- 7. El admin cambia las horas de cierre como la tolerancia: con su policy y con auditoria.
grant update (hora_cierre_mediodia, hora_cierre_noche) on table public.configuracion_de_caja to authenticated;

-- Permisos
revoke all on function
  public.caja_turno_con_ventas(uuid, date, smallint),
  public.caja_turno_con_cierre(uuid, date, smallint),
  public.caja_dia_sin_abrir(uuid, date),
  public.caja_hora_del_turno(uuid, smallint),
  public.caja_turno_de_ayer_sin_cerrar(uuid, date)
  from public, anon, authenticated;
revoke all on function public.caja_estado_del_turno(timestamptz) from public, anon;
revoke all on function public.caja_estado_del_mostrador() from public, anon;
revoke all on function public.caja_postergar_cierre() from public, anon;
revoke all on function public.cierres_turnos_pendientes(date, date, timestamptz) from public, anon;
grant execute on function public.caja_estado_del_turno(timestamptz) to authenticated;
grant execute on function public.caja_estado_del_mostrador() to authenticated;
grant execute on function public.caja_postergar_cierre() to authenticated;
grant execute on function public.cierres_turnos_pendientes(date, date, timestamptz) to authenticated;

-- 20261119140001_medio_fuera_de_caja

-- Cierre por tipo de venta (pedido 99), primera parte: el medio de pago de lo que no entra al
-- cajon (PedidosYa pagado online, una transferencia a otra cuenta). Va solo: un valor nuevo de un
-- enum no se puede usar en la misma transaccion en que se agrega.
alter type public.medio_de_caja add value if not exists 'fuera_de_caja';

-- 20261119140100_cierre_por_tipo

-- Cierre por tipo de venta (pedido 99): el admin marca que tipos se controlan en el cierre; el
-- mostrador vende con el tipo que se elija; y el cierre de cada turno anota, por cada tipo
-- controlado, lo que dice su facturacion (total y, si se quiere, cantidad), que se compara con lo
-- cargado de ese tipo en el turno.

-- 1. Que tipos se controlan. Local no: es la caja.
alter table public.canales_de_venta
  add column if not exists se_controla_en_el_cierre boolean not null default false;
alter table public.canales_de_venta drop constraint if exists canales_de_venta_local_no_se_controla;
alter table public.canales_de_venta
  add constraint canales_de_venta_local_no_se_controla
  check (not (de_sistema and se_controla_en_el_cierre));
grant update (se_controla_en_el_cierre) on table public.canales_de_venta to authenticated;

-- 2. Lo anotado de cada tipo en un cierre. Lo escriben solo las funciones del cierre.
create table if not exists public.controles_de_cierre (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  cierre_id uuid not null references public.cierres_de_caja (id),
  canal_id uuid not null references public.canales_de_venta (id),
  cantidad integer check (cantidad is null or cantidad >= 0),
  total_centavos bigint not null check (total_centavos >= 0),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  constraint controles_de_cierre_uno_por_tipo unique (cierre_id, canal_id)
);
create index if not exists controles_de_cierre_local on public.controles_de_cierre (local_id);

drop trigger if exists marcar_actualizacion on public.controles_de_cierre;
create trigger marcar_actualizacion before update on public.controles_de_cierre
  for each row execute function public.marcar_actualizacion();
drop trigger if exists auditar on public.controles_de_cierre;
create trigger auditar after insert or update on public.controles_de_cierre
  for each row execute function public.auditar();

alter table public.controles_de_cierre enable row level security;
revoke all on table public.controles_de_cierre from anon, authenticated;
grant select on table public.controles_de_cierre to authenticated;

drop policy if exists "controles: el admin activo ve los de su local" on public.controles_de_cierre;
create policy "controles: el admin activo ve los de su local" on public.controles_de_cierre
  for select to authenticated
  using (public.es_admin_activo() and local_id = public.local_del_usuario());

drop policy if exists "controles: caja activa ve los de sus cierres" on public.controles_de_cierre;
create policy "controles: caja activa ve los de sus cierres" on public.controles_de_cierre
  for select to authenticated
  using (public.es_caja_activa() and exists (
    select 1 from public.cierres_de_caja c
     where c.id = cierre_id and c.cargado_por = (select auth.uid())));

-- 3. Anotar los controles de un cierre: solo tipos del local que se controlan. Al editar, el
--    mismo tipo cambia su fila.
create or replace function public.cierres_anotar_controles(el_local uuid, el_cierre uuid, datos jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from jsonb_array_elements(coalesce(datos -> 'controles', '[]')) k
              where not exists (select 1 from public.canales_de_venta c
                                 where c.id = (k ->> 'canal_id')::uuid and c.local_id = el_local
                                   and c.se_controla_en_el_cierre)) then
    raise exception 'Ese tipo de venta no se controla en el cierre' using errcode = 'PC311';
  end if;
  insert into public.controles_de_cierre (local_id, cierre_id, canal_id, cantidad, total_centavos)
  select el_local, el_cierre, (k ->> 'canal_id')::uuid, (k ->> 'cantidad')::integer,
         (k ->> 'total_centavos')::bigint
    from jsonb_array_elements(coalesce(datos -> 'controles', '[]')) k
  on conflict (cierre_id, canal_id) do update
    set cantidad = excluded.cantidad, total_centavos = excluded.total_centavos;
end
$$;


-- cierres_guardar y cierres_editar suman los controles. Se envuelven: lo demas no cambia.
alter function public.cierres_guardar(jsonb) rename to cierres_guardar_caja;
create or replace function public.cierres_guardar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo uuid;
begin
  nuevo := public.cierres_guardar_caja(datos);
  perform public.cierres_anotar_controles(public.local_del_usuario(), nuevo, datos);
  return nuevo;
end
$$;

alter function public.cierres_editar(uuid, jsonb) rename to cierres_editar_caja;
create or replace function public.cierres_editar(el_id uuid, datos jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.cierres_editar_caja(el_id, datos);
  perform public.cierres_anotar_controles(public.local_del_usuario(), el_id, datos);
end
$$;

-- 4. Lo anotado de cada tipo y lo cargado de ese tipo en la fecha y el turno del cierre.
create or replace function public.cierres_controles(desde date, hasta date)
returns table (
  cierre_id uuid, canal_id uuid, tipo text, cantidad integer, total_centavos bigint,
  ventas_cantidad bigint, ventas_centavos bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return query
  select k.cierre_id, k.canal_id, t.nombre, k.cantidad, k.total_centavos,
         count(v.id)::bigint, coalesce(sum(v.total_centavos), 0)::bigint
    from public.controles_de_cierre k
    join public.cierres_de_caja c on c.id = k.cierre_id
    join public.canales_de_venta t on t.id = k.canal_id
    left join public.ventas v on v.local_id = c.local_id and v.canal_id = k.canal_id
         and v.fecha = c.fecha and v.turno = c.turno and v.estado = 'cerrada' and not v.anulado
   where c.fecha between desde and hasta
     and ((public.es_admin_activo() and c.local_id = public.local_del_usuario())
          or (c.cargado_por = (select auth.uid()) and public.es_caja_activa()))
   group by k.cierre_id, k.canal_id, t.nombre, k.cantidad, k.total_centavos
   order by t.nombre;
end
$$;

-- 5. Los tipos que se eligen en Vender, sin montos: Caja no lee la tabla de tipos.
create or replace function public.caja_tipos_para_vender()
returns table (id uuid, nombre text, de_sistema boolean, se_controla_en_el_cierre boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para vender' using errcode = '42501';
  end if;
  return query
  select c.id, c.nombre, c.de_sistema, c.se_controla_en_el_cierre
    from public.canales_de_venta c
   where c.local_id = public.local_del_usuario() and c.activo
   order by c.de_sistema desc, c.nombre;
end
$$;

-- 6. El mostrador vende con el tipo elegido; sin elegirlo, Local.
create or replace function public.ventas_tipo_del_mostrador(el_local uuid, datos jsonb)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  el_tipo uuid;
begin
  if datos ->> 'canal_id' is null then
    select c.id into el_tipo from public.canales_de_venta c where c.local_id = el_local and c.de_sistema;
    return el_tipo;
  end if;
  select c.id into el_tipo from public.canales_de_venta c
   where c.id = (datos ->> 'canal_id')::uuid and c.local_id = el_local and c.activo;
  if el_tipo is null then
    raise exception 'Ese tipo de venta no esta disponible' using errcode = 'PV316';
  end if;
  return el_tipo;
end
$$;

create or replace function public.ventas_guardar_mostrador(datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_clave uuid := (datos ->> 'clave')::uuid;
  e record;
  el_tipo uuid;
  el_total bigint;
  nueva uuid;
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para vender' using errcode = '42501';
  end if;
  -- La misma clave otra vez (un toque repetido, un reintento sin conexion): la que ya estaba.
  select v.id, v.total_centavos into nueva, el_total
    from public.ventas v where v.local_id = el_local and v.clave = la_clave;
  if nueva is not null then
    return jsonb_build_object('id', nueva, 'total_centavos', el_total);
  end if;
  select * into e from public.caja_estado_del_turno(now());
  if e.motivo = 'cerrada' then
    raise exception 'La caja de hoy ya cerro' using errcode = 'PV315';
  elsif e.trabado then
    raise exception 'Es hora del cierre de caja' using errcode = 'PV314';
  end if;
  el_tipo := public.ventas_tipo_del_mostrador(el_local, datos);
  el_total := public.ventas_validar_mostrador(el_local, datos);
  insert into public.ventas (local_id, origen, fecha, estado, total_centavos, canal_id, clave,
                             en_la_caja, turno)
  values (el_local, 'mostrador', e.fecha, 'cerrada', el_total, el_tipo, la_clave, true, e.turno)
  returning id into nueva;
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos)
  select el_local, nueva, r.producto_id, r.presentacion_id, r.descripcion, r.cantidad,
         r.precio_centavos, (r.cantidad * r.precio_centavos)::bigint
    from public.ventas_renglones_del_mostrador(el_local, datos) r;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  select el_local, nueva, (p ->> 'medio')::public.medio_de_caja, (p ->> 'monto_centavos')::bigint
    from jsonb_array_elements(datos -> 'pagos') p;
  return jsonb_build_object('id', nueva, 'total_centavos', el_total);
end
$$;

-- Permisos
revoke all on function
  public.cierres_anotar_controles(uuid, uuid, jsonb),
  public.cierres_guardar_caja(jsonb),
  public.cierres_editar_caja(uuid, jsonb),
  public.ventas_tipo_del_mostrador(uuid, jsonb)
  from public, anon, authenticated;
revoke all on function public.cierres_guardar(jsonb) from public, anon;
revoke all on function public.cierres_editar(uuid, jsonb) from public, anon;
revoke all on function public.cierres_controles(date, date) from public, anon;
revoke all on function public.caja_tipos_para_vender() from public, anon;
grant execute on function public.cierres_guardar(jsonb) to authenticated;
grant execute on function public.cierres_editar(uuid, jsonb) to authenticated;
grant execute on function public.cierres_controles(date, date) to authenticated;
grant execute on function public.caja_tipos_para_vender() to authenticated;

-- 20261119120000_materia_prima

-- Materia prima (pedido 94): los insumos y las formas en que se compran, con su precio de
-- referencia. Solo el admin activo de su local los ve y los cambia; nadie borra. El costo
-- de hoy de cada insumo no se guarda: lo calcula costo_de_insumos(), que mientras no exista
-- Compras solo mira las referencias.

do $$
begin
  create type public.unidad_de_uso as enum ('g', 'ml', 'unidad');
exception when duplicate_object then null;
end $$;

create table if not exists public.insumos (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  nombre text not null check (char_length(nombre) between 1 and 100),
  unidad_de_uso public.unidad_de_uso not null,
  observaciones text check (observaciones is null or char_length(observaciones) between 1 and 500),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists insumos_local_nombre on public.insumos (local_id, nombre);

create table if not exists public.formas_de_compra (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  insumo_id uuid not null references public.insumos (id),
  proveedor_id uuid references public.proveedores (id),
  como_se_compra text not null check (char_length(como_se_compra) between 1 and 100),
  -- En la unidad de uso del insumo: la bolsa de 25 kg trae 25000 g.
  contenido numeric(14, 3) not null check (contenido > 0),
  precio_referencia_centavos bigint check (precio_referencia_centavos is null or precio_referencia_centavos > 0),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists formas_de_compra_local on public.formas_de_compra (local_id);
create index if not exists formas_de_compra_insumo on public.formas_de_compra (insumo_id);
create index if not exists formas_de_compra_proveedor on public.formas_de_compra (proveedor_id);

-- El insumo y el proveedor tienen que ser del mismo local que la forma, y un insumo
-- desactivado no se compra de una forma nueva.
create or replace function public.formas_de_compra_reglas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.insumos i
                  where i.id = new.insumo_id and i.local_id = new.local_id) then
    raise exception 'Ese insumo no esta disponible' using errcode = 'PI301';
  end if;
  if new.proveedor_id is not null and not exists (
       select 1 from public.proveedores p
        where p.id = new.proveedor_id and p.local_id = new.local_id) then
    raise exception 'Ese proveedor no esta disponible' using errcode = 'PI301';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.insumos i
                                       where i.id = new.insumo_id and i.activo) then
    raise exception 'Reactiva primero el insumo' using errcode = 'PI302';
  end if;
  return new;
end;
$$;

revoke all on function public.formas_de_compra_reglas() from public, anon, authenticated;

drop trigger if exists reglas on public.formas_de_compra;
create trigger reglas before insert or update on public.formas_de_compra
  for each row execute function public.formas_de_compra_reglas();

drop trigger if exists marcar_actualizacion on public.insumos;
create trigger marcar_actualizacion before update on public.insumos
  for each row execute function public.marcar_actualizacion();
drop trigger if exists auditar on public.insumos;
create trigger auditar after insert or update on public.insumos
  for each row execute function public.auditar('busqueda');
drop trigger if exists marcar_actualizacion on public.formas_de_compra;
create trigger marcar_actualizacion before update on public.formas_de_compra
  for each row execute function public.marcar_actualizacion();
drop trigger if exists auditar on public.formas_de_compra;
create trigger auditar after insert or update on public.formas_de_compra
  for each row execute function public.auditar();

-- Permisos: el local sale de la sesion y una forma no se pasa a otro insumo.

alter table public.insumos enable row level security;
alter table public.formas_de_compra enable row level security;

revoke all on table public.insumos, public.formas_de_compra from anon, authenticated;
grant select on table public.insumos, public.formas_de_compra to authenticated;
grant insert (nombre, unidad_de_uso, observaciones) on table public.insumos to authenticated;
grant update (nombre, unidad_de_uso, observaciones, activo) on table public.insumos to authenticated;
grant insert (insumo_id, proveedor_id, como_se_compra, contenido, precio_referencia_centavos)
  on table public.formas_de_compra to authenticated;
grant update (proveedor_id, como_se_compra, contenido, precio_referencia_centavos, activo)
  on table public.formas_de_compra to authenticated;

drop policy if exists "insumos: el admin activo ve los de su local" on public.insumos;
create policy "insumos: el admin activo ve los de su local" on public.insumos
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "insumos: el admin activo carga en su local" on public.insumos;
create policy "insumos: el admin activo carga en su local" on public.insumos
  for insert to authenticated
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "insumos: el admin activo cambia los de su local" on public.insumos;
create policy "insumos: el admin activo cambia los de su local" on public.insumos
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop policy if exists "formas_de_compra: el admin activo ve las de su local" on public.formas_de_compra;
create policy "formas_de_compra: el admin activo ve las de su local" on public.formas_de_compra
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "formas_de_compra: el admin activo carga en su local" on public.formas_de_compra;
create policy "formas_de_compra: el admin activo carga en su local" on public.formas_de_compra
  for insert to authenticated
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "formas_de_compra: el admin activo cambia las de su local" on public.formas_de_compra;
create policy "formas_de_compra: el admin activo cambia las de su local" on public.formas_de_compra
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- Lo que cuesta hoy cada insumo, en centavos por unidad de uso y con fraccion de centavo.
-- Security invoker: cada uno ve solo los insumos que su RLS le deja ver.
create or replace function public.costo_de_insumos()
returns table (insumo_id uuid, costo_por_unidad numeric, origen text, fecha_origen date)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.id,
         round(f.precio_referencia_centavos / f.contenido, 6),
         case when f.id is not null then 'referencia' end,
         null::date
    from public.insumos i
    left join lateral (
      select fc.id, fc.precio_referencia_centavos, fc.contenido
        from public.formas_de_compra fc
       where fc.insumo_id = i.id and fc.activo and fc.precio_referencia_centavos is not null
       order by fc.fecha_actualizacion desc, fc.fecha_creacion desc
       limit 1
    ) f on true;
$$;

revoke all on function public.costo_de_insumos() from public, anon;
grant execute on function public.costo_de_insumos() to authenticated;


-- 20261119140000_recetas_y_costos

-- Recetas y Costos (pedido 95): la receta de cada producto (y la propia de una presentacion),
-- las unidades y el agregado de cada presentacion y los margenes del local. El costo no se
-- guarda: lo calcula costos_de_productos(), en un solo lugar, para la pantalla y para la venta.
-- Solo el admin activo de su local lo ve; la receta se guarda entera con recetas_guardar().

create table if not exists public.recetas (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  producto_id uuid not null references public.productos (id),
  -- Null: la receta de una unidad del producto. Con valor: la propia de esa presentacion.
  presentacion_id uuid references public.presentaciones (id),
  rinde numeric(10, 3) not null default 1 check (rinde > 0),
  desperdicio_porcentaje numeric(5, 2) not null default 0
    check (desperdicio_porcentaje between 0 and 50),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  constraint recetas_una_por_presentacion unique nulls not distinct (producto_id, presentacion_id)
);

create table if not exists public.renglones_de_receta (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  receta_id uuid not null references public.recetas (id),
  insumo_id uuid not null references public.insumos (id),
  -- En la unidad de uso del insumo.
  cantidad numeric(14, 3) not null check (cantidad > 0),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  constraint renglones_de_receta_un_insumo unique (receta_id, insumo_id)
);

-- Cuanto es cada forma lo dice el Menu (presentaciones.unidades o gramos); aca, solo el agregado
-- (20261124130000_costos_con_la_medida_del_menu, pedido 112).
create table if not exists public.costos_de_presentacion (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  presentacion_id uuid not null unique references public.presentaciones (id),
  agregado_centavos bigint not null default 0 check (agregado_centavos >= 0),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create table if not exists public.configuracion_de_costos (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null unique default public.local_del_usuario() references public.locales (id),
  margen_objetivo_porcentaje integer not null default 65
    check (margen_objetivo_porcentaje between 1 and 95),
  margen_minimo_porcentaje integer not null default 50
    check (margen_minimo_porcentaje between 0 and 95),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  check (margen_minimo_porcentaje <= margen_objetivo_porcentaje)
);

create index if not exists recetas_local on public.recetas (local_id);
create index if not exists recetas_producto on public.recetas (producto_id);
create index if not exists renglones_de_receta_receta on public.renglones_de_receta (receta_id);
create index if not exists renglones_de_receta_insumo on public.renglones_de_receta (insumo_id);
create index if not exists costos_de_presentacion_local on public.costos_de_presentacion (local_id);

-- Las unidades se cargan solo para una presentacion del mismo local.
create or replace function public.costos_de_presentacion_reglas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.presentaciones p
                  where p.id = new.presentacion_id and p.local_id = new.local_id) then
    raise exception 'Esa presentacion no esta disponible' using errcode = 'PK301';
  end if;
  return new;
end;
$$;

-- La unidad de uso no cambia si el insumo ya esta en una receta: cambiaria sus cantidades.
create or replace function public.insumos_reglas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.unidad_de_uso is distinct from old.unidad_de_uso
     and exists (select 1 from public.renglones_de_receta r where r.insumo_id = new.id) then
    raise exception 'Ese insumo ya esta en una receta: no cambia en que se mide'
      using errcode = 'PI303';
  end if;
  return new;
end;
$$;

revoke all on function public.costos_de_presentacion_reglas() from public, anon, authenticated;
revoke all on function public.insumos_reglas() from public, anon, authenticated;

drop trigger if exists reglas on public.costos_de_presentacion;
create trigger reglas before insert or update on public.costos_de_presentacion
  for each row execute function public.costos_de_presentacion_reglas();
drop trigger if exists reglas on public.insumos;
create trigger reglas before update on public.insumos
  for each row execute function public.insumos_reglas();

do $$
declare
  tabla text;
begin
  foreach tabla in array array['recetas', 'renglones_de_receta', 'costos_de_presentacion',
                               'configuracion_de_costos'] loop
    execute format('drop trigger if exists marcar_actualizacion on public.%I', tabla);
    execute format('create trigger marcar_actualizacion before update on public.%I
                    for each row execute function public.marcar_actualizacion()', tabla);
    execute format('drop trigger if exists auditar on public.%I', tabla);
    execute format('create trigger auditar after insert or update on public.%I
                    for each row execute function public.auditar()', tabla);
    execute format('alter table public.%I enable row level security', tabla);
    execute format('revoke all on table public.%I from anon, authenticated', tabla);
    execute format('grant select on table public.%I to authenticated', tabla);
    execute format('drop policy if exists "%s: el admin activo ve lo de su local" on public.%I',
                   tabla, tabla);
    execute format('create policy "%s: el admin activo ve lo de su local" on public.%I
                    for select to authenticated
                    using ((select public.es_admin_activo())
                           and local_id = (select public.local_del_usuario()))', tabla, tabla);
  end loop;
end $$;

-- Recetas y renglones se escriben solo con recetas_guardar; el agregado y los margenes, directo.
grant insert (presentacion_id, agregado_centavos)
  on table public.costos_de_presentacion to authenticated;
grant update (agregado_centavos) on table public.costos_de_presentacion to authenticated;
grant insert (margen_objetivo_porcentaje, margen_minimo_porcentaje)
  on table public.configuracion_de_costos to authenticated;
grant update (margen_objetivo_porcentaje, margen_minimo_porcentaje)
  on table public.configuracion_de_costos to authenticated;

do $$
declare
  tabla text;
begin
  foreach tabla in array array['costos_de_presentacion', 'configuracion_de_costos'] loop
    execute format('drop policy if exists "%s: el admin activo carga en su local" on public.%I',
                   tabla, tabla);
    execute format('create policy "%s: el admin activo carga en su local" on public.%I
                    for insert to authenticated
                    with check ((select public.es_admin_activo())
                                and local_id = (select public.local_del_usuario()))', tabla, tabla);
    execute format('drop policy if exists "%s: el admin activo cambia lo de su local" on public.%I',
                   tabla, tabla);
    execute format('create policy "%s: el admin activo cambia lo de su local" on public.%I
                    for update to authenticated
                    using ((select public.es_admin_activo())
                           and local_id = (select public.local_del_usuario()))
                    with check ((select public.es_admin_activo())
                                and local_id = (select public.local_del_usuario()))', tabla, tabla);
  end loop;
end $$;

-- Controles de recetas_guardar: el producto y la presentacion son del local y de la misma
-- categoria; los insumos son del local, no se repiten y hay al menos uno.
create or replace function public.recetas_controlar(el_local uuid, datos jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_producto uuid := (datos ->> 'producto_id')::uuid;
  la_presentacion uuid := nullif(datos ->> 'presentacion_id', '')::uuid;
  renglones jsonb := coalesce(datos -> 'renglones', '[]'::jsonb);
begin
  if not exists (select 1 from public.productos p where p.id = el_producto and p.local_id = el_local)
     or (la_presentacion is not null and not exists (
           select 1 from public.presentaciones pr join public.productos p on p.categoria_id = pr.categoria_id
            where pr.id = la_presentacion and p.id = el_producto)) then
    raise exception 'Ese producto o esa presentacion no estan disponibles' using errcode = 'PK301';
  end if;
  if jsonb_array_length(renglones) = 0 then
    raise exception 'La receta necesita al menos un insumo' using errcode = 'PK304';
  end if;
  if (select count(*) <> count(distinct e ->> 'insumo_id') from jsonb_array_elements(renglones) e) then
    raise exception 'Un insumo esta dos veces en la receta' using errcode = 'PK303';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where not exists (select 1 from public.insumos i
                                 where i.id = (e ->> 'insumo_id')::uuid and i.local_id = el_local)) then
    raise exception 'Ese insumo no esta disponible' using errcode = 'PK301';
  end if;
end;
$$;

-- Guarda la receta entera en una transaccion: la crea o la actualiza, carga o reactiva cada
-- renglon y desactiva los que no vinieron. Un insumo desactivado solo sigue si ya estaba.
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
    -- En estas categorias la receta del producto rinde en unidades, no en gramos (pedido 112).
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

-- Lo que ve el admin: el calculo de su local. Para cualquier otro, nada.
create or replace function public.costos_de_productos()
returns table (producto_id uuid, presentacion_id uuid, costo_centavos bigint, estado text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.* from public.costos_de_productos_del_local(public.local_del_usuario()) c
   where public.es_admin_activo();
$$;

revoke all on function public.recetas_controlar(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.costos_de_productos_del_local(uuid) from public, anon, authenticated;
revoke all on function public.recetas_guardar(jsonb) from public, anon;
revoke all on function public.costos_de_productos() from public, anon;
grant execute on function public.recetas_guardar(jsonb) to authenticated;
grant execute on function public.costos_de_productos() to authenticated;

-- 20261119150000_todos_los_tipos_se_controlan

-- Todos los tipos de venta se controlan en el cierre, salvo Local, que es la caja (Santiago,
-- 2026-11-19): los que ya existen y los nuevos. Nadie lo cambia: lo pone la base al guardar.

update public.canales_de_venta set se_controla_en_el_cierre = not de_sistema
 where se_controla_en_el_cierre is distinct from not de_sistema;

create or replace function public.tipos_se_controlan_salvo_local()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.se_controla_en_el_cierre := not new.de_sistema;
  return new;
end
$$;

drop trigger if exists se_controla_salvo_local on public.canales_de_venta;
create trigger se_controla_salvo_local before insert or update on public.canales_de_venta
  for each row execute function public.tipos_se_controlan_salvo_local();

revoke update (se_controla_en_el_cierre) on table public.canales_de_venta from authenticated;
revoke all on function public.tipos_se_controlan_salvo_local() from public, anon, authenticated;

-- 20261119160000_compras
-- Compras (pedido 96): el pedido opcional, la recepcion con lo que llego y a que precio, y el
-- gasto de Mercaderia (pagado o por pagar) que genera cada compra. La compra pagada con la
-- caja se arma sobre su gasto "Sin clasificar". Todo se escribe con funciones, en una sola
-- transaccion; costo_de_insumos() pasa a tomar el precio de la ultima compra recibida.

do $$
begin
  create type public.estado_de_compra as enum ('pedida', 'recibida');
exception when duplicate_object then null;
end $$;

create table if not exists public.compras (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  proveedor_id uuid not null references public.proveedores (id),
  estado public.estado_de_compra not null,
  -- El dia que llego; vacio mientras esta pedida.
  fecha date,
  otros_cargos_centavos bigint not null default 0 check (otros_cargos_centavos >= 0),
  total_centavos bigint not null default 0 check (total_centavos >= 0),
  factura text check (factura is null or char_length(factura) between 1 and 60),
  gasto_id uuid references public.gastos (id),
  por_pagar_id uuid references public.gastos_por_pagar (id),
  clave uuid,
  anulado boolean not null default false,
  motivo_anulacion text check (motivo_anulacion is null or char_length(motivo_anulacion) <= 300),
  anulado_por uuid references public.perfiles (id) on delete set null,
  fecha_anulacion timestamptz,
  creado_por uuid default auth.uid() references public.perfiles (id) on delete set null,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  check (estado = 'pedida' or fecha is not null)
);

create unique index if not exists compras_clave on public.compras (local_id, clave);
create index if not exists compras_local_fecha on public.compras (local_id, fecha);
create index if not exists compras_proveedor on public.compras (proveedor_id);

create table if not exists public.renglones_de_compra (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  compra_id uuid not null references public.compras (id),
  forma_de_compra_id uuid not null references public.formas_de_compra (id),
  cantidad_pedida numeric(12, 3) check (cantidad_pedida is null or cantidad_pedida > 0),
  cantidad numeric(12, 3) not null default 0 check (cantidad >= 0),
  -- Lo que se pago por cada unidad de la forma de compra; cero es una bonificacion.
  precio_unitario_centavos bigint not null default 0 check (precio_unitario_centavos >= 0),
  subtotal_centavos bigint not null default 0 check (subtotal_centavos >= 0),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index if not exists renglones_de_compra_compra on public.renglones_de_compra (compra_id);
create index if not exists renglones_de_compra_forma on public.renglones_de_compra (forma_de_compra_id);

-- Solo para mostrar: el gasto o lo por pagar que genero una compra lleva a ella.
alter table public.gastos add column if not exists compra_id uuid references public.compras (id);
alter table public.gastos_por_pagar add column if not exists compra_id uuid
  references public.compras (id);

create or replace trigger marcar_actualizacion before update on public.compras
  for each row execute function public.marcar_actualizacion();
create or replace trigger auditar after insert or update on public.compras
  for each row execute function public.auditar('anulado_por', 'fecha_anulacion');
create or replace trigger marcar_actualizacion before update on public.renglones_de_compra
  for each row execute function public.marcar_actualizacion();
create or replace trigger auditar after insert or update on public.renglones_de_compra
  for each row execute function public.auditar();

alter table public.compras enable row level security;
alter table public.renglones_de_compra enable row level security;
revoke all on table public.compras, public.renglones_de_compra from anon, authenticated;
grant select on table public.compras, public.renglones_de_compra to authenticated;

do $$
declare
  tabla text;
begin
  foreach tabla in array array['compras', 'renglones_de_compra'] loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = tabla) then
      execute format('create policy "%s: el admin activo ve lo de su local" on public.%I
                      for select to authenticated
                      using ((select public.es_admin_activo())
                             and local_id = (select public.local_del_usuario()))', tabla, tabla);
    end if;
  end loop;
end $$;

-- Las reglas de gastos, iguales, mas una salida: al anular una compra pagada con la caja, su
-- gasto vuelve a "Sin clasificar", que a mano no se elige.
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
  if tg_op = 'UPDATE' and old.cierre_id is not null then
    if new.monto_centavos <> old.monto_centavos or new.fecha <> old.fecha
       or new.medio_de_pago <> old.medio_de_pago then
      raise exception 'El monto de un gasto de caja se corrige anulando el cierre' using errcode = 'PC305';
    end if;
    if new.anulado and coalesce(current_setting('manteca.anulando_cierre', true), '') <> 'si' then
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
  -- Lo que cargaron los fijos antes de lo por pagar entro con el medio de su plantilla; un
  -- pago, como cualquiera.
  if new.cierre_id is null
     and not (tg_op = 'INSERT' and new.recurrente_id is not null and new.por_pagar_id is null) then
    perform public.gastos_exigir_medio(new.medio_de_pago::text,
      case when tg_op = 'UPDATE' then old.medio_de_pago::text end);
  end if;
  -- Lo de un fijo, un cierre o un pago entra tal cual, aunque la categoria ya no se use.
  if tg_op = 'INSERT' and (new.recurrente_id is not null or new.cierre_id is not null
                           or new.por_pagar_id is not null) then
    return new;
  end if;
  if tg_op = 'UPDATE' and coalesce(current_setting('manteca.desde_compras', true), '') = 'si' then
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

create or replace function public.compras_exigir_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para hacer esto' using errcode = 'PU300';
  end if;
end;
$$;

create or replace function public.compras_categoria(el_local uuid, el_nombre text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.categorias_de_gasto c where c.local_id = el_local and c.nombre = el_nombre;
$$;

-- El proveedor es del local y esta activo; cada renglon es una forma activa del local, de ese
-- proveedor o sin proveedor, con cantidad mayor que cero.
create or replace function public.compras_controlar(el_local uuid, el_proveedor uuid, renglones jsonb)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.proveedores p
                  where p.id = el_proveedor and p.local_id = el_local and p.activo) then
    raise exception 'Ese proveedor no esta disponible' using errcode = 'PU301';
  end if;
  if jsonb_array_length(coalesce(renglones, '[]'::jsonb)) = 0 then
    raise exception 'La compra necesita al menos un renglon' using errcode = 'PU303';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where not exists (select 1 from public.formas_de_compra f
                                 where f.id = (e ->> 'forma_de_compra_id')::uuid
                                   and f.local_id = el_local and f.activo
                                   and (f.proveedor_id is null or f.proveedor_id = el_proveedor))) then
    raise exception 'Esa forma de compra no es de este proveedor' using errcode = 'PU304';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where coalesce((e ->> 'cantidad')::numeric, 0) <= 0) then
    raise exception 'Cada renglon lleva una cantidad' using errcode = 'PU310';
  end if;
end;
$$;

-- Carga lo que llego: cambia el renglon pedido de esa forma o agrega uno nuevo.
create or replace function public.compras_cargar_renglones(el_local uuid, la_compra uuid, renglones jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e jsonb;
  la_cantidad numeric;
  el_precio bigint;
begin
  for e in select * from jsonb_array_elements(renglones) loop
    la_cantidad := (e ->> 'cantidad')::numeric;
    el_precio := coalesce((e ->> 'precio_unitario_centavos')::bigint, 0);
    update public.renglones_de_compra r
       set cantidad = la_cantidad, precio_unitario_centavos = el_precio,
           subtotal_centavos = round(la_cantidad * el_precio)::bigint
     where r.compra_id = la_compra and r.forma_de_compra_id = (e ->> 'forma_de_compra_id')::uuid;
    if not found then
      insert into public.renglones_de_compra (local_id, compra_id, forma_de_compra_id, cantidad,
                                              precio_unitario_centavos, subtotal_centavos)
      values (el_local, la_compra, (e ->> 'forma_de_compra_id')::uuid, la_cantidad, el_precio,
              round(la_cantidad * el_precio)::bigint);
    end if;
  end loop;
end;
$$;

-- El gasto pagado o lo por pagar de la compra, en Mercaderia, con el proveedor y el total.
create or replace function public.compras_generar_pago(la_compra uuid, pago jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
  mercaderia uuid;
  descripcion text;
  nuevo uuid;
begin
  select * into c from public.compras where id = la_compra;
  mercaderia := public.compras_categoria(c.local_id, 'Mercadería');
  descripcion := 'Compra' || coalesce(' ' || c.factura, '');
  if pago ->> 'tipo' = 'por_pagar' then
    insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                         descripcion, proveedor_id, comprobante, compra_id)
    values (c.local_id, (pago ->> 'vencimiento')::date, mercaderia, c.total_centavos, descripcion,
            c.proveedor_id, c.factura, c.id)
    returning id into nuevo;
    update public.compras set por_pagar_id = nuevo where id = c.id;
  elsif pago ->> 'tipo' = 'pagada' then
    insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion,
                               proveedor_id, medio_de_pago, comprobante, compra_id)
    values (c.local_id, (pago ->> 'fecha')::date, mercaderia, c.total_centavos, descripcion,
            c.proveedor_id, (pago ->> 'medio')::public.medio_de_pago, c.factura, c.id)
    returning id into nuevo;
    update public.compras set gasto_id = nuevo where id = c.id;
  else
    raise exception 'Elegi si se pago o queda por pagar' using errcode = 'PU311';
  end if;
end;
$$;

create or replace function public.compras_ya_cargada(el_local uuid, datos jsonb)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.compras c
   where c.local_id = el_local and c.clave = nullif(datos ->> 'clave', '')::uuid;
$$;

-- Recibe un pedido o carga una compra directa, con su gasto, en una sola transaccion.
create or replace function public.compras_recibir(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_compra uuid := nullif(datos ->> 'compra_id', '')::uuid;
  el_proveedor uuid := (datos ->> 'proveedor_id')::uuid;
  la_fecha date := (datos ->> 'fecha')::date;
  otros bigint := coalesce((datos ->> 'otros_cargos_centavos')::bigint, 0);
  la_factura text := nullif(trim(datos ->> 'factura'), '');
  ya uuid;
  el_total bigint;
begin
  perform public.compras_exigir_admin();
  ya := public.compras_ya_cargada(el_local, datos);
  if ya is not null then
    return ya;
  end if;
  if la_fecha is null or la_fecha > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'La fecha de la compra no puede ser futura' using errcode = 'PU302';
  end if;
  perform public.compras_controlar(el_local, el_proveedor, datos -> 'renglones');
  if la_compra is null then
    insert into public.compras (local_id, proveedor_id, estado, fecha, otros_cargos_centavos,
                                factura, clave)
    values (el_local, el_proveedor, 'recibida', la_fecha, otros, la_factura,
            nullif(datos ->> 'clave', '')::uuid)
    returning id into la_compra;
  else
    update public.compras c
       set estado = 'recibida', fecha = la_fecha, otros_cargos_centavos = otros, factura = la_factura
     where c.id = la_compra and c.local_id = el_local and c.estado = 'pedida' and not c.anulado
       and c.proveedor_id = el_proveedor;
    if not found then
      raise exception 'Ese pedido ya se recibio o se anulo' using errcode = 'PU306';
    end if;
  end if;
  perform public.compras_cargar_renglones(el_local, la_compra, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) + otros into el_total
    from public.renglones_de_compra r where r.compra_id = la_compra;
  if el_total <= 0 then
    raise exception 'La compra no puede ser de cero' using errcode = 'PU305';
  end if;
  update public.compras set total_centavos = el_total where id = la_compra;
  perform public.compras_generar_pago(la_compra, datos -> 'pago');
  return la_compra;
end;
$$;

-- Un pedido al proveedor: no genera gasto ni cambia precios hasta que se recibe.
create or replace function public.compras_pedir(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_proveedor uuid := (datos ->> 'proveedor_id')::uuid;
  la_compra uuid;
begin
  perform public.compras_exigir_admin();
  la_compra := public.compras_ya_cargada(el_local, datos);
  if la_compra is not null then
    return la_compra;
  end if;
  perform public.compras_controlar(el_local, el_proveedor, datos -> 'renglones');
  insert into public.compras (local_id, proveedor_id, estado, clave)
  values (el_local, el_proveedor, 'pedida', nullif(datos ->> 'clave', '')::uuid)
  returning id into la_compra;
  insert into public.renglones_de_compra (local_id, compra_id, forma_de_compra_id, cantidad_pedida)
  select el_local, la_compra, (e ->> 'forma_de_compra_id')::uuid, (e ->> 'cantidad')::numeric
    from jsonb_array_elements(datos -> 'renglones') e;
  return la_compra;
end;
$$;

-- Una compra pagada con la caja: se arma sobre su gasto "Sin clasificar", sin crear otro. La
-- diferencia entre el monto y los renglones va a otros cargos.
create or replace function public.compras_desde_gasto(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_proveedor uuid := (datos ->> 'proveedor_id')::uuid;
  g public.gastos;
  la_compra uuid;
  suma bigint;
begin
  perform public.compras_exigir_admin();
  select * into g from public.gastos
   where id = (datos ->> 'gasto_id')::uuid and local_id = el_local and cierre_id is not null
     and not anulado and compra_id is null
     and categoria_id = public.compras_categoria(el_local, 'Sin clasificar');
  if not found then
    raise exception 'Ese gasto ya no esta para clasificar' using errcode = 'PU312';
  end if;
  perform public.compras_controlar(el_local, el_proveedor, datos -> 'renglones');
  insert into public.compras (local_id, proveedor_id, estado, fecha, factura, gasto_id, clave)
  values (el_local, el_proveedor, 'recibida', g.fecha, nullif(trim(datos ->> 'factura'), ''), g.id,
          nullif(datos ->> 'clave', '')::uuid)
  returning id into la_compra;
  perform public.compras_cargar_renglones(el_local, la_compra, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) into suma
    from public.renglones_de_compra r where r.compra_id = la_compra;
  if suma > g.monto_centavos then
    raise exception 'Los renglones pasan el monto del gasto' using errcode = 'PU307';
  end if;
  update public.compras set otros_cargos_centavos = g.monto_centavos - suma,
         total_centavos = g.monto_centavos
   where id = la_compra;
  update public.gastos set categoria_id = public.compras_categoria(el_local, 'Mercadería'),
         proveedor_id = el_proveedor, compra_id = la_compra
   where id = g.id;
  return la_compra;
end;
$$;

-- Anula la compra y lo que genero. Un gasto de caja no se anula: vuelve a "Sin clasificar".
create or replace function public.compras_anular(la_compra uuid, motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
  el_motivo text := nullif(trim(motivo), '');
begin
  perform public.compras_exigir_admin();
  select * into c from public.compras
   where id = la_compra and local_id = public.local_del_usuario() and not anulado;
  if not found then
    raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
  end if;
  if el_motivo is null then
    raise exception 'Escribi el motivo de la anulacion' using errcode = 'PU309';
  end if;
  if c.gasto_id is not null and exists (select 1 from public.gastos g
                                         where g.id = c.gasto_id and g.cierre_id is not null) then
    perform set_config('manteca.desde_compras', 'si', true);
    update public.gastos set categoria_id = public.compras_categoria(c.local_id, 'Sin clasificar'),
           proveedor_id = null, compra_id = null
     where id = c.gasto_id;
    perform set_config('manteca.desde_compras', '', true);
  elsif c.gasto_id is not null then
    update public.gastos set anulado = true, motivo_anulacion = 'Se anulo la compra: ' || el_motivo
     where id = c.gasto_id and not anulado;
  end if;
  if c.por_pagar_id is not null then
    update public.gastos_por_pagar set anulado = true,
           motivo_anulacion = 'Se anulo la compra: ' || el_motivo
     where id = c.por_pagar_id and not anulado;
  end if;
  update public.compras set anulado = true, motivo_anulacion = el_motivo,
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
end;
$$;

-- Lo que cuesta hoy cada insumo: el precio de la ultima compra recibida y no anulada (por la
-- fecha de la compra y despues por la carga) o, si no hay, la referencia de la forma cambiada
-- por ultima vez. Una bonificacion a $0 no cuenta.
create or replace function public.costo_de_insumos()
returns table (insumo_id uuid, costo_por_unidad numeric, origen text, fecha_origen date)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.id,
         coalesce(ultima.costo, round(ref.precio_referencia_centavos / ref.contenido, 6)),
         case when ultima.costo is not null then 'compra'
              when ref.id is not null then 'referencia' end,
         ultima.fecha
    from public.insumos i
    left join lateral (
      select round(r.precio_unitario_centavos / f.contenido, 6) as costo, c.fecha
        from public.renglones_de_compra r
        join public.compras c on c.id = r.compra_id
        join public.formas_de_compra f on f.id = r.forma_de_compra_id
       where f.insumo_id = i.id and c.estado = 'recibida' and not c.anulado
         and r.precio_unitario_centavos > 0 and r.cantidad > 0
       order by c.fecha desc, c.fecha_creacion desc, r.fecha_creacion desc
       limit 1
    ) ultima on true
    left join lateral (
      select fc.id, fc.precio_referencia_centavos, fc.contenido
        from public.formas_de_compra fc
       where fc.insumo_id = i.id and fc.activo and fc.precio_referencia_centavos is not null
       order by fc.fecha_actualizacion desc, fc.fecha_creacion desc
       limit 1
    ) ref on true;
$$;

revoke all on function public.compras_exigir_admin() from public, anon, authenticated;
revoke all on function public.compras_categoria(uuid, text) from public, anon, authenticated;
revoke all on function public.compras_controlar(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.compras_cargar_renglones(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.compras_generar_pago(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.compras_ya_cargada(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.compras_recibir(jsonb) from public, anon;
revoke all on function public.compras_pedir(jsonb) from public, anon;
revoke all on function public.compras_desde_gasto(jsonb) from public, anon;
revoke all on function public.compras_anular(uuid, text) from public, anon;
grant execute on function public.compras_recibir(jsonb) to authenticated;
grant execute on function public.compras_pedir(jsonb) to authenticated;
grant execute on function public.compras_desde_gasto(jsonb) to authenticated;
grant execute on function public.compras_anular(uuid, text) to authenticated;

-- 20261119170000_costo_de_lo_vendido
-- El costo de lo vendido (pedido 97): cada renglon de venta guarda el costo de ese momento,
-- con el mismo calculo que la pantalla Costos, y Reportes suma la ganancia por producto. Lo
-- completa un disparador al cargar el renglon, asi vale para el mostrador y la venta a mano
-- sin cambiar sus funciones. Caja vende pero no lee la columna: no ve las ventas.

alter table public.renglones_de_venta add column if not exists costo_unitario_centavos bigint
  check (costo_unitario_centavos is null or costo_unitario_centavos >= 0);

create or replace function public.renglones_de_venta_costo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.costo_unitario_centavos is null and new.producto_id is not null
     and new.presentacion_id is not null then
    select c.costo_centavos into new.costo_unitario_centavos
      from public.costos_de_productos_del_local(new.local_id) c
     where c.producto_id = new.producto_id and c.presentacion_id = new.presentacion_id
       and c.estado = 'ok';
  end if;
  return new;
end;
$$;

revoke all on function public.renglones_de_venta_costo() from public, anon, authenticated;

create or replace trigger costo_al_vender before insert on public.renglones_de_venta
  for each row execute function public.renglones_de_venta_costo();

-- Por producto, en el periodo y sin lo anulado: unidades, ventas, costo y ganancia. La
-- ganancia se cuenta sobre lo que tiene costo; lo que no, se dice aparte.
create or replace function public.ganancia_por_producto(desde date, hasta date)
returns table (
  producto_id uuid, producto text, unidades numeric, ventas_centavos bigint,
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
    select r.producto_id, coalesce(p.nombre, min(r.descripcion)),
           sum(r.cantidad),
           sum(r.cobrado_centavos)::bigint,
           coalesce(sum(round(r.cantidad * r.costo_unitario_centavos)), 0)::bigint,
           (coalesce(sum(r.cobrado_centavos) filter (where r.costo_unitario_centavos is not null), 0)
             - coalesce(sum(round(r.cantidad * r.costo_unitario_centavos)), 0))::bigint,
           (count(*) filter (where r.costo_unitario_centavos is null))::integer
      from public.renglones_cobrados(desde, hasta) r
      left join public.productos p on p.id = r.producto_id
     group by r.producto_id, p.nombre
     order by 6 desc, 2;
end
$$;

revoke all on function public.ganancia_por_producto(date, date) from public, anon;
grant execute on function public.ganancia_por_producto(date, date) to authenticated;

-- 20261119180000_volver_a_la_receta_del_producto
-- Una presentacion que tenia su receta propia vuelve a usar la del producto: la propia se
-- desactiva (nada se borra) y queda en la auditoria. Sigue al pedido 95.

create or replace function public.recetas_usar_la_del_producto(el_producto uuid, la_presentacion uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para hacer esto' using errcode = 'PK300';
  end if;
  update public.recetas set activo = false
   where producto_id = el_producto and presentacion_id = la_presentacion
     and local_id = public.local_del_usuario() and activo;
  if not found then
    raise exception 'Esa presentacion no tiene receta propia' using errcode = 'PK305';
  end if;
end;
$$;

revoke all on function public.recetas_usar_la_del_producto(uuid, uuid) from public, anon;
grant execute on function public.recetas_usar_la_del_producto(uuid, uuid) to authenticated;

-- 20261119190000_compras_y_sus_gastos
-- El gasto y lo por pagar de una compra van con ella (verificacion funcional, hallazgos 5 y 7):
-- no se anulan ni cambian el monto sueltos desde Gastos (PG212: se anula la compra), y si su
-- gasto de caja se anula por el cierre (al anularlo o editarlo), la compra se anula con el.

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
  if tg_op = 'UPDATE' and old.cierre_id is not null then
    if new.monto_centavos <> old.monto_centavos or new.fecha <> old.fecha
       or new.medio_de_pago <> old.medio_de_pago then
      raise exception 'El monto de un gasto de caja se corrige anulando el cierre' using errcode = 'PC305';
    end if;
    if new.anulado and coalesce(current_setting('manteca.anulando_cierre', true), '') <> 'si' then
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
  if new.cierre_id is null
     and not (tg_op = 'INSERT' and new.recurrente_id is not null and new.por_pagar_id is null) then
    perform public.gastos_exigir_medio(new.medio_de_pago::text,
      case when tg_op = 'UPDATE' then old.medio_de_pago::text end);
  end if;
  if tg_op = 'INSERT' and (new.recurrente_id is not null or new.cierre_id is not null
                           or new.por_pagar_id is not null) then
    return new;
  end if;
  if tg_op = 'UPDATE' and coalesce(current_setting('manteca.desde_compras', true), '') = 'si' then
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

create or replace function public.reglas_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fijo public.gastos_recurrentes;
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if tg_op = 'UPDATE' then
    if old.anulado then
      raise exception 'Lo anulado no se cambia' using errcode = 'PG204';
    end if;
    if old.compra_id is not null
       and (new.anulado or new.monto_centavos <> old.monto_centavos)
       and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si' then
      raise exception 'Es lo por pagar de una compra: se anula la compra' using errcode = 'PG212';
    end if;
    if new.anulado then
      if coalesce(trim(new.motivo_anulacion), '') = '' then
        raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
      end if;
      if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
        raise exception 'Ya esta pagado: se anula el pago' using errcode = 'PG210';
      end if;
      new.anulado_por := (select auth.uid());
      new.fecha_anulacion := now();
    end if;
    return new;
  end if;
  if new.recurrente_id is null then
    if new.medio_de_pago is not null then
      perform public.gastos_exigir_medio(new.medio_de_pago::text, null);
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, null);
    return new;
  end if;
  select * into fijo from public.gastos_recurrentes r
   where r.id = new.recurrente_id and r.local_id = new.local_id;
  if not found or ((select auth.uid()) is not null and not (
       fijo.activo and new.vencimiento > hoy
       and new.vencimiento >= coalesce(fijo.generar_desde, fijo.primer_vencimiento)
       and public.es_vencimiento_del_fijo(fijo.primer_vencimiento, fijo.frecuencia,
                                          new.vencimiento))) then
    raise exception 'Esa fecha no es un proximo pago del fijo' using errcode = 'PG211';
  end if;
  new.categoria_id := fijo.categoria_id;
  new.proveedor_id := fijo.proveedor_id;
  new.descripcion := fijo.descripcion;
  new.monto_centavos := fijo.monto_centavos;
  new.medio_de_pago := fijo.medio_de_pago;
  return new;
end
$$;

-- Anular la compra anula lo que genero, ahora marcado como hecho desde Compras.
create or replace function public.compras_anular(la_compra uuid, motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
  el_motivo text := nullif(trim(motivo), '');
begin
  perform public.compras_exigir_admin();
  select * into c from public.compras
   where id = la_compra and local_id = public.local_del_usuario() and not anulado;
  if not found then
    raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
  end if;
  if el_motivo is null then
    raise exception 'Escribi el motivo de la anulacion' using errcode = 'PU309';
  end if;
  perform set_config('manteca.desde_compras', 'si', true);
  if c.gasto_id is not null and exists (select 1 from public.gastos g
                                         where g.id = c.gasto_id and g.cierre_id is not null) then
    update public.gastos set categoria_id = public.compras_categoria(c.local_id, 'Sin clasificar'),
           proveedor_id = null, compra_id = null
     where id = c.gasto_id;
  elsif c.gasto_id is not null then
    update public.gastos set anulado = true, motivo_anulacion = 'Se anulo la compra: ' || el_motivo
     where id = c.gasto_id and not anulado;
  end if;
  if c.por_pagar_id is not null then
    update public.gastos_por_pagar set anulado = true,
           motivo_anulacion = 'Se anulo la compra: ' || el_motivo
     where id = c.por_pagar_id and not anulado;
  end if;
  perform set_config('manteca.desde_compras', '', true);
  update public.compras set anulado = true, motivo_anulacion = el_motivo,
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
end;
$$;

-- Si el gasto de una compra se anula por su cierre, la compra se anula con el: la plata con
-- la que se pago ya no esta, y el insumo vuelve al precio anterior.
create or replace function public.anular_compra_del_gasto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.anulado and not old.anulado and old.compra_id is not null
     and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si' then
    update public.compras
       set anulado = true, motivo_anulacion = left('Se anulo su gasto: ' || new.motivo_anulacion, 300),
           anulado_por = (select auth.uid()), fecha_anulacion = now()
     where id = old.compra_id and not anulado;
  end if;
  return new;
end;
$$;

revoke all on function public.anular_compra_del_gasto() from public, anon, authenticated;

create or replace trigger anular_su_compra after update on public.gastos
  for each row execute function public.anular_compra_del_gasto();

-- Migracion 20261121130000_acciones_rapidas_de_caja (pedido 105).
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
as $
declare
  el_local uuid := public.local_del_usuario();
  el_tipo text := datos ->> 'tipo';
  el_monto bigint := (datos ->> 'monto_centavos')::bigint;
  el_detalle text := trim(coalesce(datos ->> 'detalle', ''));
  el_momento timestamptz := least(coalesce((datos ->> 'anotado_en')::timestamptz, now()), now());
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
  if el_momento < now() - interval '24 hours' then
    raise exception 'Se anoto hace mas de un dia' using errcode = 'PC321';
  end if;
  select * into e from public.caja_estado_del_turno(el_momento);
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
$;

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

-- Indices de la auditoria (pedido 107): sin ellos, la lista y las fichas recorrian toda la tabla.
create index if not exists auditoria_por_fecha on public.auditoria (fecha desc, id desc);
create index if not exists auditoria_por_dato on public.auditoria (tabla, registro_id);
create index if not exists auditoria_por_persona on public.auditoria (usuario_id, fecha desc);

-- 20261124140000_proveedores_de_formas (pedido 114)
-- La presentacion (Bolsa de 25 kg) es del insumo y no lleva proveedor ni precio; quien la vende
-- y a cuanto se une desde Proveedores (Santiago, 2026-11-24, pedido 114): una presentacion la
-- venden varios proveedores y un proveedor vende varias. Cada forma con proveedor pasa a ser
-- una union con su precio; una forma sin proveedor pierde su precio de referencia.

create table if not exists public.proveedores_de_formas (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null default public.local_del_usuario() references public.locales (id),
  proveedor_id uuid not null references public.proveedores (id),
  forma_de_compra_id uuid not null references public.formas_de_compra (id),
  precio_referencia_centavos bigint
    check (precio_referencia_centavos is null or precio_referencia_centavos > 0),
  activo boolean not null default true,
  creado_por uuid default auth.uid(),
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  unique (proveedor_id, forma_de_compra_id)
);

create index if not exists proveedores_de_formas_local on public.proveedores_de_formas (local_id);
create index if not exists proveedores_de_formas_forma
  on public.proveedores_de_formas (forma_de_compra_id);

-- Lo de hoy pasa solo, antes de los disparadores: no es un alta nueva para la auditoria.
insert into public.proveedores_de_formas (local_id, proveedor_id, forma_de_compra_id,
                                          precio_referencia_centavos, activo, fecha_creacion,
                                          fecha_actualizacion)
select f.local_id, f.proveedor_id, f.id, f.precio_referencia_centavos, f.activo,
       f.fecha_creacion, f.fecha_actualizacion
  from public.formas_de_compra f
 where f.proveedor_id is not null
on conflict (proveedor_id, forma_de_compra_id) do nothing;

-- El proveedor y la presentacion son del mismo local; a una presentacion desactivada o a un
-- proveedor desactivado no se les suma nada nuevo.
create or replace function public.proveedores_de_formas_reglas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.proveedores p
                  where p.id = new.proveedor_id and p.local_id = new.local_id)
     or not exists (select 1 from public.formas_de_compra f
                     where f.id = new.forma_de_compra_id and f.local_id = new.local_id) then
    raise exception 'Ese proveedor o esa forma de compra no esta disponible' using errcode = 'PI301';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.formas_de_compra f
                                       where f.id = new.forma_de_compra_id and f.activo) then
    raise exception 'Reactiva primero la forma de compra' using errcode = 'PI304';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.proveedores p
                                       where p.id = new.proveedor_id and p.activo) then
    raise exception 'Reactiva primero el proveedor' using errcode = 'PI305';
  end if;
  return new;
end;
$$;

revoke all on function public.proveedores_de_formas_reglas() from public, anon, authenticated;

drop trigger if exists reglas on public.proveedores_de_formas;
create trigger reglas before insert or update on public.proveedores_de_formas
  for each row execute function public.proveedores_de_formas_reglas();
drop trigger if exists marcar_actualizacion on public.proveedores_de_formas;
create trigger marcar_actualizacion before update on public.proveedores_de_formas
  for each row execute function public.marcar_actualizacion();
drop trigger if exists auditar on public.proveedores_de_formas;
create trigger auditar after insert or update on public.proveedores_de_formas
  for each row execute function public.auditar();

-- Permisos: el local sale de la sesion, y una union no se pasa a otro proveedor ni a otra forma.
alter table public.proveedores_de_formas enable row level security;
revoke all on table public.proveedores_de_formas from anon, authenticated;
grant select on table public.proveedores_de_formas to authenticated;
grant insert (proveedor_id, forma_de_compra_id, precio_referencia_centavos)
  on table public.proveedores_de_formas to authenticated;
grant update (precio_referencia_centavos, activo) on table public.proveedores_de_formas to authenticated;

drop policy if exists "proveedores_de_formas: el admin activo ve las de su local"
  on public.proveedores_de_formas;
create policy "proveedores_de_formas: el admin activo ve las de su local"
  on public.proveedores_de_formas for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "proveedores_de_formas: el admin activo carga en su local"
  on public.proveedores_de_formas;
create policy "proveedores_de_formas: el admin activo carga en su local"
  on public.proveedores_de_formas for insert to authenticated
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
drop policy if exists "proveedores_de_formas: el admin activo cambia las de su local"
  on public.proveedores_de_formas;
create policy "proveedores_de_formas: el admin activo cambia las de su local"
  on public.proveedores_de_formas for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- La forma de compra ya no lleva proveedor ni precio.
create or replace function public.formas_de_compra_reglas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.insumos i
                  where i.id = new.insumo_id and i.local_id = new.local_id) then
    raise exception 'Ese insumo no esta disponible' using errcode = 'PI301';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.insumos i
                                       where i.id = new.insumo_id and i.activo) then
    raise exception 'Reactiva primero el insumo' using errcode = 'PI302';
  end if;
  return new;
end;
$$;

revoke update (proveedor_id, precio_referencia_centavos) on table public.formas_de_compra
  from authenticated;
revoke insert (proveedor_id, precio_referencia_centavos) on table public.formas_de_compra
  from authenticated;

-- En una compra entra solo lo que se le compra a ese proveedor: union y forma activas.
create or replace function public.compras_controlar(el_local uuid, el_proveedor uuid, renglones jsonb)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.proveedores p
                  where p.id = el_proveedor and p.local_id = el_local and p.activo) then
    raise exception 'Ese proveedor no esta disponible' using errcode = 'PU301';
  end if;
  if jsonb_array_length(coalesce(renglones, '[]'::jsonb)) = 0 then
    raise exception 'La compra necesita al menos un renglon' using errcode = 'PU303';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where not exists (select 1 from public.formas_de_compra f
                                  join public.proveedores_de_formas pf
                                    on pf.forma_de_compra_id = f.id
                                 where f.id = (e ->> 'forma_de_compra_id')::uuid
                                   and f.local_id = el_local and f.activo
                                   and pf.proveedor_id = el_proveedor and pf.activo)) then
    raise exception 'Esa forma de compra no es de este proveedor' using errcode = 'PU304';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where coalesce((e ->> 'cantidad')::numeric, 0) <= 0) then
    raise exception 'Cada renglon lleva una cantidad' using errcode = 'PU310';
  end if;
end;
$$;

-- Sin compras, el costo sale del precio de proveedor cambiado por ultima vez, de una union
-- activa, de un proveedor activo y de una forma activa.
create or replace function public.costo_de_insumos()
returns table (insumo_id uuid, costo_por_unidad numeric, origen text, fecha_origen date)
language sql
stable
set search_path = ''
as $$
  select i.id,
         coalesce(ultima.costo, round(ref.precio_referencia_centavos / ref.contenido, 6)),
         case when ultima.costo is not null then 'compra'
              when ref.id is not null then 'referencia' end,
         ultima.fecha
    from public.insumos i
    left join lateral (
      select round(r.precio_unitario_centavos / f.contenido, 6) as costo, c.fecha
        from public.renglones_de_compra r
        join public.compras c on c.id = r.compra_id
        join public.formas_de_compra f on f.id = r.forma_de_compra_id
       where f.insumo_id = i.id and c.estado = 'recibida' and not c.anulado
         and r.precio_unitario_centavos > 0 and r.cantidad > 0
       order by c.fecha desc, c.fecha_creacion desc, r.fecha_creacion desc
       limit 1
    ) ultima on true
    left join lateral (
      select pf.id, pf.precio_referencia_centavos, f.contenido
        from public.proveedores_de_formas pf
        join public.formas_de_compra f on f.id = pf.forma_de_compra_id
        join public.proveedores p on p.id = pf.proveedor_id
       where f.insumo_id = i.id and f.activo and pf.activo and p.activo
         and pf.precio_referencia_centavos is not null
       order by pf.fecha_actualizacion desc, pf.fecha_creacion desc
       limit 1
    ) ref on true;
$$;

alter table public.formas_de_compra drop column if exists proveedor_id;
alter table public.formas_de_compra drop column if exists precio_referencia_centavos;

-- 20261125120000_mercaderia_en_gastos (pedido 118)
-- La compra de mercaderia es un gasto de Mercaderia con su detalle (pedido 118, Santiago,
-- 2026-11-25): todo gasto de Mercaderia suma lo que vino, al cargarlo o despues; el detalle se
-- saca sin perder el gasto, y se anula todo junto. La Mercaderia se reconoce por una marca y no
-- por su nombre, que el admin puede cambiar.

-- La marca: una por local, la Mercaderia de arranque. Nadie la escribe desde la app.
alter table public.categorias_de_gasto
  add column if not exists es_mercaderia boolean not null default false;
update public.categorias_de_gasto set es_mercaderia = true
 where nombre = 'Mercadería' and not de_sistema and not es_mercaderia;
create unique index if not exists categorias_de_gasto_una_mercaderia
  on public.categorias_de_gasto (local_id) where es_mercaderia;

create or replace function public.reglas_de_categorias_de_gasto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.de_sistema and (new.nombre is distinct from old.nombre or new.activo is distinct from old.activo) then
    raise exception 'Sin clasificar no se cambia' using errcode = 'PG206';
  end if;
  if old.es_mercaderia and not new.activo then
    raise exception 'La Mercaderia no se desactiva: es la de las compras' using errcode = 'PG213';
  end if;
  return new;
end
$$;

-- La categoria de la mercaderia del local, por su marca.
create or replace function public.compras_mercaderia(el_local uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.categorias_de_gasto c where c.local_id = el_local and c.es_mercaderia;
$$;
revoke all on function public.compras_mercaderia(uuid) from public, anon, authenticated;

create or replace function public.compras_generar_pago(la_compra uuid, pago jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
  mercaderia uuid;
  descripcion text;
  nuevo uuid;
begin
  select * into c from public.compras where id = la_compra;
  mercaderia := public.compras_mercaderia(c.local_id);
  descripcion := 'Compra' || coalesce(' ' || c.factura, '');
  if pago ->> 'tipo' = 'por_pagar' then
    insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                         descripcion, proveedor_id, comprobante, compra_id)
    values (c.local_id, (pago ->> 'vencimiento')::date, mercaderia, c.total_centavos, descripcion,
            c.proveedor_id, c.factura, c.id)
    returning id into nuevo;
    update public.compras set por_pagar_id = nuevo where id = c.id;
  elsif pago ->> 'tipo' = 'pagada' then
    insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion,
                               proveedor_id, medio_de_pago, comprobante, compra_id)
    values (c.local_id, (pago ->> 'fecha')::date, mercaderia, c.total_centavos, descripcion,
            c.proveedor_id, (pago ->> 'medio')::public.medio_de_pago, c.factura, c.id)
    returning id into nuevo;
    update public.compras set gasto_id = nuevo where id = c.id;
  else
    raise exception 'Elegi si se pago o queda por pagar' using errcode = 'PU311';
  end if;
end;
$$;

-- Lo que vino, sobre un gasto que ya existe: cualquiera de Mercaderia sin detalle y sin anular
-- (cargado a mano, de la caja o el pago de algo por pagar), o uno viejo "Sin clasificar". El
-- monto no cambia: lo que no suman los renglones va a otros cargos.
create or replace function public.compras_desde_gasto(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_proveedor uuid := (datos ->> 'proveedor_id')::uuid;
  g public.gastos;
  la_compra uuid;
  suma bigint;
begin
  perform public.compras_exigir_admin();
  la_compra := public.compras_ya_cargada(el_local, datos);
  if la_compra is not null then
    return la_compra;
  end if;
  select ga.* into g from public.gastos ga
   where ga.id = (datos ->> 'gasto_id')::uuid and ga.local_id = el_local
     and not ga.anulado and ga.compra_id is null
     and ga.categoria_id in (public.compras_mercaderia(el_local),
                             public.compras_categoria(el_local, 'Sin clasificar'))
     and not exists (select 1 from public.gastos_por_pagar p
                      where p.id = ga.por_pagar_id and p.compra_id is not null);
  if not found then
    raise exception 'Ese gasto no se puede detallar' using errcode = 'PU312';
  end if;
  perform public.compras_controlar(el_local, el_proveedor, datos -> 'renglones');
  insert into public.compras (local_id, proveedor_id, estado, fecha, factura, gasto_id, clave)
  values (el_local, el_proveedor, 'recibida', g.fecha, nullif(trim(datos ->> 'factura'), ''), g.id,
          nullif(datos ->> 'clave', '')::uuid)
  returning id into la_compra;
  perform public.compras_cargar_renglones(el_local, la_compra, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) into suma
    from public.renglones_de_compra r where r.compra_id = la_compra;
  if suma > g.monto_centavos then
    raise exception 'Los renglones pasan el monto del gasto' using errcode = 'PU307';
  end if;
  update public.compras set otros_cargos_centavos = g.monto_centavos - suma,
         total_centavos = g.monto_centavos
   where id = la_compra;
  update public.gastos set categoria_id = public.compras_mercaderia(el_local),
         proveedor_id = el_proveedor, compra_id = la_compra
   where id = g.id;
  return la_compra;
end;
$$;

-- Anula el gasto de la compra y lo por pagar, con su pago si ya se pago. Si el gasto era el pago
-- de algo por pagar, eso tambien. Interna: la llama compras_anular.
create or replace function public.compras_anular_lo_suyo(c public.compras, el_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente uuid;
begin
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where id = c.gasto_id and not anulado
  returning por_pagar_id into pendiente;
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where por_pagar_id = c.por_pagar_id and not anulado;
  update public.gastos_por_pagar set anulado = true, motivo_anulacion = el_motivo
   where id in (c.por_pagar_id, pendiente) and not anulado;
end;
$$;
revoke all on function public.compras_anular_lo_suyo(public.compras, text)
  from public, anon, authenticated;

-- Anular una compra: solo el detalle (el gasto o lo por pagar quedan, como Mercaderia sin
-- detalle) o todo. Un gasto de la caja no se anula aca, se anula desde la caja (PC306), y ya no
-- vuelve a "Sin clasificar".
drop function if exists public.compras_anular(uuid, text);
create or replace function public.compras_anular(la_compra uuid, motivo text,
                                                 solo_el_detalle boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
  el_motivo text := nullif(trim(motivo), '');
begin
  perform public.compras_exigir_admin();
  select * into c from public.compras
   where id = la_compra and local_id = public.local_del_usuario() and not anulado;
  if not found then
    raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
  end if;
  if el_motivo is null then
    raise exception 'Escribi el motivo de la anulacion' using errcode = 'PU309';
  end if;
  if not solo_el_detalle and exists (select 1 from public.gastos g where g.id = c.gasto_id
                                       and (g.cierre_id is not null or g.anotado_en_el_turno)) then
    raise exception 'Un gasto de caja se anula desde la caja' using errcode = 'PC306';
  end if;
  perform set_config('manteca.desde_compras', 'si', true);
  if solo_el_detalle then
    update public.gastos set compra_id = null where id = c.gasto_id;
    update public.gastos_por_pagar set compra_id = null where id = c.por_pagar_id;
  else
    perform public.compras_anular_lo_suyo(c, 'Se anulo la compra: ' || el_motivo);
  end if;
  perform set_config('manteca.desde_compras', '', true);
  update public.compras set anulado = true, motivo_anulacion = el_motivo,
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
end;
$$;
revoke all on function public.compras_anular(uuid, text, boolean) from public, anon;
grant execute on function public.compras_anular(uuid, text, boolean) to authenticated;

-- 20261126120000_cambiar_pedido (pedido 124)
-- Cambiar un pedido sin recibir (Santiago, 2026-11-26, pedido 124): se anula el anterior y se
-- crea el nuevo en una sola transaccion. Nada se borra. El nuevo conserva la fecha del
-- anterior, para que el aviso de pedido atrasado no vuelva a empezar.

create or replace function public.compras_cambiar_pedido(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  anterior public.compras;
  la_nueva uuid;
begin
  perform public.compras_exigir_admin();
  -- La misma carga mandada dos veces devuelve lo ya creado.
  la_nueva := public.compras_ya_cargada(el_local, datos);
  if la_nueva is not null then
    return la_nueva;
  end if;
  select * into anterior from public.compras
   where id = (datos ->> 'pedido_id')::uuid and local_id = el_local
     and proveedor_id = (datos ->> 'proveedor_id')::uuid
     and estado = 'pedida' and not anulado
     for update;
  if not found then
    raise exception 'Ese pedido ya se recibio o se anulo' using errcode = 'PU306';
  end if;
  la_nueva := public.compras_pedir(datos);
  perform public.compras_anular(anterior.id, 'Se cambió el pedido');
  update public.compras set fecha_creacion = anterior.fecha_creacion where id = la_nueva;
  return la_nueva;
end;
$$;

revoke all on function public.compras_cambiar_pedido(jsonb) from public, anon;
grant execute on function public.compras_cambiar_pedido(jsonb) to authenticated;

-- Lo anotado en el turno dice si quien mira lo puede anular (quien lo anoto o el admin), para que
-- la pantalla no ofrezca un Anular que la base rechaza (pedido 126). No cambia ni borra datos.
drop function if exists public.caja_movimientos_del_turno(date, smallint);

create or replace function public.caja_movimientos_del_turno(
  la_fecha date default null, el_turno smallint default null)
returns table (
  id uuid, tipo text, monto_centavos bigint, detalle text, categoria_id uuid, categoria text,
  persona text, hora timestamptz, puede_anular boolean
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
         coalesce(p.nombre, 'Usuario'), m.fecha_creacion,
         coalesce(public.es_admin_activo() or m.creado_por = (select auth.uid()), false)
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
         coalesce(public.es_admin_activo() or g.creado_por = (select auth.uid()), false)
    from public.gastos g
    join public.categorias_de_gasto cat on cat.id = g.categoria_id
    left join public.perfiles p on p.id = g.creado_por
   where g.local_id = el_local and g.fecha = f and g.turno = t
     and g.anotado_en_el_turno and not g.anulado and g.cierre_id is null
  order by 8;
end
$$;

revoke all on function public.caja_movimientos_del_turno(date, smallint) from public, anon;
grant execute on function public.caja_movimientos_del_turno(date, smallint) to authenticated;

-- El admin elige que tipos de venta se controlan en el cierre (Santiago, 2026-11-26, pedido 126):
-- deja sin efecto lo del 2026-11-19, cuando todos los tipos se controlaban y nadie lo cambiaba.
-- Un tipo nuevo arranca controlado; Local, el del mostrador, no se puede controlar (PV312).
-- No cambia datos ni cierres ya guardados.

create or replace function public.tipos_se_controlan_salvo_local()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.se_controla_en_el_cierre := not new.de_sistema;
  elsif new.de_sistema and new.se_controla_en_el_cierre then
    raise exception 'Local es el tipo de venta del mostrador: no se controla en el cierre'
      using errcode = 'PV312';
  end if;
  return new;
end
$$;

grant update (se_controla_en_el_cierre) on table public.canales_de_venta to authenticated;

-- 20261127120000_reportes_en_seis_apartados

-- Reportes en seis apartados (pedido 129): lecturas nuevas para el admin, de su local. Ventas por
-- momento, por medio de pago y por persona; lo que se dejo de cobrar; gastos por proveedor; fijos
-- y variables; y productos de la carta sin ventas. No cambia tablas ni lo que ya leen Inicio y
-- los otros reportes.

-- 1. Lo cerrado y sin anular, por dia de la semana (1 lunes), hora en Argentina y turno. La hora
--    es nula si la venta se cobro otro dia que el suyo (una venta a mano de un dia anterior).
create or replace function public.reporte_ventas_por_momento(desde date, hasta date)
returns table (dia_semana integer, hora integer, turno integer, ventas bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    with m as (
      select extract(isodow from ve.fecha)::integer dia,
             case when (ve.cerrada_en at time zone 'America/Argentina/Buenos_Aires')::date = ve.fecha
                  then extract(hour from ve.cerrada_en at time zone 'America/Argentina/Buenos_Aires')::integer
             end la_hora,
             ve.turno::integer el_turno, ve.total_centavos
        from public.ventas ve
       where ve.local_id = public.local_del_usuario() and ve.estado = 'cerrada' and not ve.anulado
         and ve.fecha between desde and hasta
    )
    select m.dia, m.la_hora, m.el_turno, count(*)::bigint, sum(m.total_centavos)::bigint
      from m
     group by m.dia, m.la_hora, m.el_turno
     order by 1, 2 nulls last, 3;
end
$$;

-- 2. Lo cobrado con cada medio. Lo que los pagos de una venta no cubren (alguna vieja de Fudo)
--    va como sin_medio: lo repartido suma siempre el total de las ventas.
create or replace function public.reporte_ventas_por_medio(desde date, hasta date)
returns table (medio text, ventas bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    with ve as (
      select v.id, v.total_centavos
        from public.ventas v
       where v.local_id = public.local_del_usuario() and v.estado = 'cerrada' and not v.anulado
         and v.fecha between desde and hasta
    ), cobrado as (
      select p.medio::text el_medio, p.venta_id, p.monto_centavos monto
        from public.pagos_de_venta p join ve on ve.id = p.venta_id
      union all
      select 'sin_medio', ve.id,
             ve.total_centavos - coalesce((select sum(p.monto_centavos) from public.pagos_de_venta p
                                            where p.venta_id = ve.id), 0)
        from ve
    )
    select c.el_medio, count(distinct c.venta_id)::bigint, sum(c.monto)::bigint
      from cobrado c
     where c.monto > 0
     group by c.el_medio
     order by c.el_medio = 'sin_medio', 3 desc, 1;
end
$$;

-- 3. Cada persona: lo que cobro, sus descuentos, sus ventas anuladas y las que edito.
create or replace function public.reporte_ventas_por_persona(desde date, hasta date)
returns table (
  persona_id uuid, persona text, ventas bigint, monto_centavos bigint, descuento_centavos bigint,
  anuladas bigint, anulado_centavos bigint, editadas bigint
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
    with ve as (
      select v.* from public.ventas v
       where v.local_id = public.local_del_usuario() and v.estado = 'cerrada'
         and v.fecha between desde and hasta
    ), cobradas as (
      select ve.creado_por quien,
             count(*) filter (where not ve.anulado) n,
             coalesce(sum(ve.total_centavos) filter (where not ve.anulado), 0) monto,
             coalesce(sum(ve.descuento_centavos) filter (where not ve.anulado), 0) descuento,
             count(*) filter (where ve.anulado) n_anuladas,
             coalesce(sum(ve.total_centavos) filter (where ve.anulado), 0) anulado
        from ve group by ve.creado_por
    ), editadas as (
      select ve.editada_por quien, count(*) n
        from ve where ve.editada and not ve.anulado and ve.editada_por is not null
       group by ve.editada_por
    )
    select coalesce(c.quien, e.quien), coalesce(p.nombre, 'Sin persona'), coalesce(c.n, 0)::bigint,
           coalesce(c.monto, 0)::bigint, coalesce(c.descuento, 0)::bigint,
           coalesce(c.n_anuladas, 0)::bigint, coalesce(c.anulado, 0)::bigint, coalesce(e.n, 0)::bigint
      from cobradas c
      full join editadas e on e.quien = c.quien
      left join public.perfiles p on p.id = coalesce(c.quien, e.quien)
     order by coalesce(c.quien, e.quien) is null, 4 desc, 2;
end
$$;

-- 4. Lo que se dejo de cobrar: una fila por venta con descuento, con un precio bajado a mano por
--    debajo del que tiene hoy el menu, anulada o editada. De una anulada cuenta todo su total, y
--    no su descuento ni sus precios bajados.
create or replace function public.reporte_lo_que_no_se_cobro(desde date, hasta date)
returns table (
  venta_id uuid, fecha date, cerrada_en timestamptz, persona text, total_centavos bigint,
  descuento_centavos bigint, motivo_descuento text, bajado_centavos bigint, motivo_precio text,
  anulada boolean, anulada_por text, motivo_anulacion text,
  editada boolean, editada_por text, motivo_edicion text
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
    with ve as (
      select v.* from public.ventas v
       where v.local_id = public.local_del_usuario() and v.estado = 'cerrada'
         and v.fecha between desde and hasta
    ), bajados as (
      select r.venta_id la_venta,
             sum(round(r.cantidad * (coalesce(propio.monto_centavos, comun.monto_centavos)
                                     - r.precio_unitario_centavos)))::bigint bajado
        from public.renglones_de_venta r
        join ve on ve.id = r.venta_id
        join public.productos pr on pr.id = r.producto_id and pr.activo
        join public.presentaciones pre on pre.id = r.presentacion_id and pre.activo
        left join public.precios propio
          on propio.presentacion_id = pre.id and propio.producto_id = pr.id and propio.activo
        left join public.precios comun
          on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
       where r.precio_cambiado
         and coalesce(propio.monto_centavos, comun.monto_centavos) > r.precio_unitario_centavos
       group by r.venta_id
    )
    select ve.id, ve.fecha, ve.cerrada_en, cobro.nombre, ve.total_centavos::bigint,
           (case when ve.anulado then 0 else ve.descuento_centavos end)::bigint, ve.motivo_descuento,
           (case when ve.anulado then 0 else coalesce(b.bajado, 0) end)::bigint, ve.motivo_precio,
           ve.anulado, anulo.nombre, ve.motivo_anulacion, ve.editada, edito.nombre, ve.motivo_edicion
      from ve
      left join bajados b on b.la_venta = ve.id
      left join public.perfiles cobro on cobro.id = ve.creado_por
      left join public.perfiles anulo on anulo.id = ve.anulado_por
      left join public.perfiles edito on edito.id = ve.editada_por
     where ve.anulado or ve.editada or ve.descuento_centavos > 0 or coalesce(b.bajado, 0) > 0
     order by ve.fecha desc, ve.cerrada_en desc nulls last, ve.id;
end
$$;

-- 5. Los gastos sin anular de cada proveedor; sin proveedor, al final.
create or replace function public.reporte_gastos_por_proveedor(desde date, hasta date)
returns table (proveedor_id uuid, proveedor text, gastos bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select g.proveedor_id, coalesce(pr.nombre, 'Sin proveedor'), count(*)::bigint,
           sum(g.monto_centavos)::bigint
      from public.gastos g
      left join public.proveedores pr on pr.id = g.proveedor_id
     where g.local_id = public.local_del_usuario() and not g.anulado
       and g.fecha between desde and hasta
     group by g.proveedor_id, pr.nombre
     order by g.proveedor_id is null, 4 desc, 2;
end
$$;

-- 6. Fijo es lo que pago un gasto fijo: con su recurrente propio o el de lo por pagar que pago.
create or replace function public.reporte_gastos_fijos(desde date, hasta date)
returns table (fijos_centavos bigint, variables_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select coalesce(sum(g.monto_centavos)
                      filter (where coalesce(g.recurrente_id, pp.recurrente_id) is not null), 0)::bigint,
           coalesce(sum(g.monto_centavos)
                      filter (where coalesce(g.recurrente_id, pp.recurrente_id) is null), 0)::bigint
      from public.gastos g
      left join public.gastos_por_pagar pp on pp.id = g.por_pagar_id
     where g.local_id = public.local_del_usuario() and not g.anulado
       and g.fecha between desde and hasta;
end
$$;

-- 7. Los productos de la carta (activos, visibles, en una categoria activa y visible, con algun
--    precio) sin ningun renglon en una venta cerrada y sin anular del periodo.
create or replace function public.reporte_productos_sin_ventas(desde date, hasta date)
returns table (producto_id uuid, producto text, categoria text)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select p.id, p.nombre, c.nombre
      from public.productos p
      join public.categorias c on c.id = p.categoria_id and c.activo and c.visible
     where p.local_id = public.local_del_usuario() and p.activo and p.visible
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
  public.reporte_ventas_por_momento(date, date),
  public.reporte_ventas_por_medio(date, date),
  public.reporte_ventas_por_persona(date, date),
  public.reporte_lo_que_no_se_cobro(date, date),
  public.reporte_gastos_por_proveedor(date, date),
  public.reporte_gastos_fijos(date, date),
  public.reporte_productos_sin_ventas(date, date)
  from public, anon;

grant execute on function
  public.reporte_ventas_por_momento(date, date),
  public.reporte_ventas_por_medio(date, date),
  public.reporte_ventas_por_persona(date, date),
  public.reporte_lo_que_no_se_cobro(date, date),
  public.reporte_gastos_por_proveedor(date, date),
  public.reporte_gastos_fijos(date, date),
  public.reporte_productos_sin_ventas(date, date)
  to authenticated;

-- Una categoria nueva arranca mostrandose en la carta (pedido 130). La carta no la muestra
-- hasta que tenga un producto visible con precio. Las categorias que ya existen no cambian.
alter table public.categorias alter column visible set default true;

-- El desperdicio de una receta llega hasta el 100 %, que duplica su costo (Santiago, 2026-11-28).
-- Antes el tope era 50 %.
alter table public.recetas drop constraint if exists recetas_desperdicio_porcentaje_check;
alter table public.recetas add constraint recetas_desperdicio_porcentaje_check
  check (desperdicio_porcentaje between 0 and 100);

-- Los buscadores encuentran «Café» escribiendo «cafe» (Santiago, 2026-11-28). Cada tabla con
-- buscador lleva su texto sin tildes y en minuscula, calculado por la base; la busqueda compara
-- contra esa columna. translate es inmutable: sirve para una columna generada.
alter table public.insumos add column if not exists busqueda text generated always as (
  lower(translate(nombre, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'))
) stored;
alter table public.proveedores add column if not exists busqueda text generated always as (
  lower(translate(nombre, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'))
) stored;
alter table public.perfiles add column if not exists busqueda text generated always as (
  lower(translate(nombre || ' ' || email, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'))
) stored;

-- 20261128120000_reportes_surtidas_y_productos_nuevos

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

-- Lo por pagar de una compra con lo que vino se paga por lo que suma la compra, y despues ese
-- pago no cambia de monto: el gasto y su detalle no pueden quedar distintos (revision de Gastos,
-- Santiago, 2026-11-28). pagos_pendientes suma la compra, para que No se paga la anule entera.

create or replace function public.datos_del_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente public.gastos_por_pagar;
begin
  select * into pendiente from public.gastos_por_pagar p
   where p.id = new.por_pagar_id and p.local_id = new.local_id and not p.anulado;
  if not found then
    raise exception 'Eso ya no esta por pagar' using errcode = 'PG209';
  end if;
  new.categoria_id := pendiente.categoria_id;
  new.proveedor_id := pendiente.proveedor_id;
  new.descripcion := pendiente.descripcion;
  new.comprobante := pendiente.comprobante;
  new.recurrente_id := pendiente.recurrente_id;
  new.vencimiento := null;
  new.cierre_id := null;
  -- El monto de una compra sale de lo que vino.
  if pendiente.compra_id is not null then
    new.monto_centavos := pendiente.monto_centavos;
  end if;
  return new;
end
$$;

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
  -- El pago de lo por pagar de una compra tampoco cambia de monto: sale de lo que vino.
  if tg_op = 'UPDATE' and old.por_pagar_id is not null
     and new.monto_centavos <> old.monto_centavos
     and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si'
     and exists (select 1 from public.gastos_por_pagar p
                  where p.id = old.por_pagar_id and p.compra_id is not null) then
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

-- Cambia lo que devuelve: se borra y se vuelve a crear, con sus permisos.
drop function if exists public.pagos_pendientes();
create function public.pagos_pendientes()
returns table (
  id uuid, vencimiento date, descripcion text, monto_centavos bigint,
  medio_de_pago public.medio_de_pago, recurrente_id uuid, categoria text, proveedor text,
  frecuencia public.frecuencia_de_gasto, compra_id uuid
)
language sql
stable
set search_path = ''
as $$
  select p.id, p.vencimiento, p.descripcion, p.monto_centavos, p.medio_de_pago, p.recurrente_id,
         c.nombre, pr.nombre, r.frecuencia, p.compra_id
    from public.gastos_por_pagar p
    join public.categorias_de_gasto c on c.id = p.categoria_id
    left join public.proveedores pr on pr.id = p.proveedor_id
    left join public.gastos_recurrentes r on r.id = p.recurrente_id
   where not p.anulado
     and not exists (select 1 from public.gastos g where g.por_pagar_id = p.id and not g.anulado)
   order by p.vencimiento, p.id
$$;

revoke all on function public.pagos_pendientes() from public, anon;
grant execute on function public.pagos_pendientes() to authenticated;

-- 20261128140000_categorias_de_gasto_fijas

-- Revision de Reportes (pedido 129): una categoria de gastos se puede marcar como fija (alquiler,
-- sueldos). Todo lo de una categoria fija cuenta como gasto fijo en el Balance, ademas de lo que
-- pago un gasto fijo. Arranca sin marcar: la marca el admin desde Gastos, en Categorias.

alter table public.categorias_de_gasto
  add column if not exists es_fija boolean not null default false;

-- El admin la marca al crear o al editar la categoria; la policy ya deja escribir solo al admin.
grant insert (es_fija), update (es_fija) on table public.categorias_de_gasto to authenticated;

create or replace function public.reporte_gastos_fijos(desde date, hasta date)
returns table (fijos_centavos bigint, variables_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    with g as (
      select g.monto_centavos,
             coalesce(g.recurrente_id, pp.recurrente_id) is not null or c.es_fija fijo
        from public.gastos g
        join public.categorias_de_gasto c on c.id = g.categoria_id
        left join public.gastos_por_pagar pp on pp.id = g.por_pagar_id
       where g.local_id = public.local_del_usuario() and not g.anulado
         and g.fecha between desde and hasta
    )
    select coalesce(sum(g.monto_centavos) filter (where g.fijo), 0)::bigint,
           coalesce(sum(g.monto_centavos) filter (where not g.fijo), 0)::bigint
      from g;
end
$$;

-- Migracion 20261127233000_formas_apagadas (pedido 132). Va al final porque faltaba en este
-- archivo; ninguna migracion posterior redefine sus funciones ni su vista.
-- Un producto puede no venderse en alguna forma de su categoria: un cafe que va solo en Grande
-- (Santiago, 2026-11-27, pedido 132). La forma apagada no se vende, no sale en la carta ni en
-- Costos. Se apagan de entrada las formas sin precio de los productos que tienen alguno.

create table if not exists public.formas_apagadas (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  producto_id uuid not null references public.productos (id),
  presentacion_id uuid not null references public.presentaciones (id),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  constraint formas_apagadas_unicas unique (producto_id, presentacion_id)
);

create index if not exists formas_apagadas_local on public.formas_apagadas (local_id);

drop trigger if exists marcar_actualizacion on public.formas_apagadas;
create trigger marcar_actualizacion before update on public.formas_apagadas
  for each row execute function public.marcar_actualizacion();
drop trigger if exists auditar on public.formas_apagadas;
create trigger auditar after insert or update on public.formas_apagadas
  for each row execute function public.auditar();

alter table public.formas_apagadas enable row level security;
revoke all on table public.formas_apagadas from anon, authenticated;
-- Se escribe solo con menu_guardar_producto.
grant select on table public.formas_apagadas to authenticated;

drop policy if exists "formas_apagadas: el admin activo ve las de su local" on public.formas_apagadas;
create policy "formas_apagadas: el admin activo ve las de su local" on public.formas_apagadas
  for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

create or replace function public.forma_apagada(el_producto uuid, la_presentacion uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.formas_apagadas fa
     where fa.producto_id = el_producto and fa.presentacion_id = la_presentacion and fa.activo
  )
$$;

-- Tiene precio si alguna forma que vende tiene uno propio o el compartido.
create or replace function public.tiene_precio(el_producto uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.productos p
      join public.presentaciones pre on pre.categoria_id = p.categoria_id and pre.activo
      join public.precios pr on pr.presentacion_id = pre.id and pr.activo
       and (pr.producto_id = p.id or pr.producto_id is null)
     where p.id = el_producto and not public.forma_apagada(p.id, pre.id)
  )
$$;

-- Las que llegan quedan apagadas, sin su precio propio; las demas se vuelven a prender.
create or replace function public.menu_escribir_formas_apagadas(
  el_local uuid, el_producto uuid, lista jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ids uuid[] := array(select (value #>> '{}')::uuid from jsonb_array_elements(coalesce(lista, '[]'::jsonb)));
  la_presentacion uuid;
begin
  foreach la_presentacion in array ids loop
    if not exists (
      select 1 from public.presentaciones pre
        join public.productos p on p.categoria_id = pre.categoria_id
       where pre.id = la_presentacion and pre.activo and p.id = el_producto
    ) then
      raise exception 'Esa presentacion no es de la categoria del producto' using errcode = 'PM106';
    end if;
    insert into public.formas_apagadas (local_id, producto_id, presentacion_id)
    values (el_local, el_producto, la_presentacion)
    on conflict on constraint formas_apagadas_unicas do update set activo = true
     where not public.formas_apagadas.activo;
    perform public.menu_poner_precio(el_local, la_presentacion, el_producto, null);
  end loop;
  update public.formas_apagadas set activo = false
   where producto_id = el_producto and activo and not (presentacion_id = any (ids));
  if not exists (
    select 1 from public.presentaciones pre
      join public.productos p on p.categoria_id = pre.categoria_id
     where p.id = el_producto and pre.activo and not (pre.id = any (ids))
  ) then
    raise exception 'El producto tiene que venderse en alguna forma' using errcode = 'PM107';
  end if;
end
$$;

create or replace function public.menu_guardar_producto(datos jsonb, confirmar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.menu_exigir_admin();
  el_producto uuid := public.menu_escribir_producto(el_local, datos);
  pide_visible boolean := coalesce((datos ->> 'visible')::boolean, false);
  ocultados jsonb := '[]'::jsonb;
begin
  perform public.menu_escribir_precios_del_producto(el_local, el_producto, datos -> 'precios');
  -- Un llamado sin la lista no cambia las formas.
  if datos ? 'apagadas' then
    perform public.menu_escribir_formas_apagadas(el_local, el_producto, datos -> 'apagadas');
  end if;
  if pide_visible and not public.tiene_precio(el_producto) then
    if not confirmar then
      raise exception 'El producto queda sin precio'
        using errcode = 'PM101', detail = jsonb_build_array(datos ->> 'nombre')::text;
    end if;
    ocultados := jsonb_build_array(datos ->> 'nombre');
  end if;
  update public.productos set visible = pide_visible and public.tiene_precio(el_producto)
   where id = el_producto;
  return jsonb_build_object('id', el_producto, 'ocultados', ocultados);
end
$$;

revoke all on function public.menu_escribir_formas_apagadas(uuid, uuid, jsonb) from public, anon, authenticated;
-- Piezas internas: solo las llaman funciones de la base.
revoke all on function public.forma_apagada(uuid, uuid) from public, anon, authenticated;

create or replace function public.catalogo_para_vender()
returns table (
  categoria_id uuid, categoria text, producto_id uuid, producto text, presentacion_id uuid,
  presentacion text, precio_centavos bigint, unidades integer, gramos integer, compartido boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para vender' using errcode = '42501';
  end if;
  return query
  select c.id, c.nombre, p.id, p.nombre, pre.id, pre.nombre,
         coalesce(propio.monto_centavos, comun.monto_centavos), pre.unidades, pre.gramos,
         propio.monto_centavos is null
    from public.categorias c
    join public.productos p on p.categoria_id = c.id and p.activo
    join public.presentaciones pre on pre.categoria_id = c.id and pre.activo
    left join public.precios propio
      on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
    left join public.precios comun
      on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
   where c.local_id = public.local_del_usuario() and c.activo
     and coalesce(propio.monto_centavos, comun.monto_centavos) is not null
     and not public.forma_apagada(p.id, pre.id)
   order by c.orden, c.id, p.orden, p.id, pre.orden, pre.id;
end
$$;

-- Una forma apagada no se puede vender: el renglon no sale y la venta no se guarda.
create or replace function public.ventas_renglones_del_mostrador(el_local uuid, datos jsonb)
returns table (
  orden bigint, producto_id uuid, presentacion_id uuid, categoria_id uuid, descripcion text,
  cantidad numeric, precio_centavos bigint, mandado_centavos bigint, unidades integer,
  gramos integer, compartido boolean, solo_centavos bigint, surtida boolean,
  precio_cambiado boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select x.orden, x.producto_id, x.presentacion_id, x.categoria_id, x.descripcion, x.cantidad,
         coalesce(x.especial, x.del_menu),
         case when x.especial is null then x.mandado else x.especial end,
         x.unidades, x.gramos, x.compartido and x.especial is null,
         case when x.gramos_forma is null then (x.cantidad * coalesce(x.especial, x.del_menu))::bigint
              else round(coalesce(x.especial, x.del_menu) * x.gramos::numeric / x.gramos_forma)::bigint end,
         false, x.especial is not null
    from (
      select r.orden, p.id producto_id, pre.id presentacion_id, p.categoria_id,
             p.nombre || ' · ' || pre.nombre
               || case when pre.gramos is null then '' else ' (' || (r.dato ->> 'gramos') || ' g)' end descripcion,
             case when pre.gramos is null then (r.dato ->> 'cantidad')::numeric
                  else (r.dato ->> 'gramos')::numeric / pre.gramos end cantidad,
             coalesce(propio.monto_centavos, comun.monto_centavos) del_menu,
             (r.dato ->> 'precio_centavos')::bigint mandado,
             (r.dato ->> 'precio_especial')::bigint especial,
             pre.unidades, pre.gramos gramos_forma,
             case when pre.gramos is null then null else (r.dato ->> 'gramos')::integer end gramos,
             propio.monto_centavos is null compartido
        from jsonb_array_elements(datos -> 'renglones') with ordinality as r (dato, orden)
        join public.productos p
          on p.id = (r.dato ->> 'producto_id')::uuid and p.local_id = el_local and p.activo
        join public.categorias c on c.id = p.categoria_id and c.activo
        join public.presentaciones pre
          on pre.id = (r.dato ->> 'presentacion_id')::uuid and pre.categoria_id = p.categoria_id and pre.activo
        left join public.precios propio
          on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
        left join public.precios comun
          on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
       where not coalesce((r.dato ->> 'surtida')::boolean, false)
         and coalesce(propio.monto_centavos, comun.monto_centavos) is not null
         and not public.forma_apagada(p.id, pre.id)
    ) x
  union all
  select r.orden, null, pre.id, c.id, c.nombre || ' surtidas · ' || pre.nombre,
         (r.dato ->> 'cantidad')::numeric, comun.monto_centavos, (r.dato ->> 'precio_centavos')::bigint,
         pre.unidades, null, true, ((r.dato ->> 'cantidad')::numeric * comun.monto_centavos)::bigint, true, false
    from jsonb_array_elements(datos -> 'renglones') with ordinality as r (dato, orden)
    join public.presentaciones pre
      on pre.id = (r.dato ->> 'presentacion_id')::uuid and pre.activo and pre.unidades is not null
         and pre.gramos is null
    join public.categorias c on c.id = pre.categoria_id and c.activo and c.local_id = el_local
    join public.precios comun
      on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
   where coalesce((r.dato ->> 'surtida')::boolean, false)
$$;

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
   where p.local_id = el_local and p.activo and not public.forma_apagada(p.id, pr.id);
$$;

-- La carta no llama funciones (corre con los permisos de su duenio): el filtro va escrito.
create or replace view public.menu_publico
with (security_invoker = false)
as
select c.id as categoria_id,
       c.nombre as categoria,
       c.subtitulo,
       c.foto,
       c.icono,
       c.orden as orden_categoria,
       comun.lista as compartidos,
       p.id as producto_id,
       p.nombre,
       p.descripcion,
       p.etiqueta,
       p.orden,
       vigentes.lista as precios
  from public.categorias c
  join public.productos p on p.categoria_id = c.id and p.visible and p.activo
  cross join lateral (
    select coalesce(
             jsonb_agg(jsonb_build_object('presentacion', pre.nombre, 'monto_centavos', pr.monto_centavos)
                       order by pre.orden, pre.id),
             '[]'::jsonb) as lista
      from public.presentaciones pre
      join public.precios pr on pr.presentacion_id = pre.id and pr.producto_id is null and pr.activo
     where pre.categoria_id = c.id and pre.activo
  ) comun
  cross join lateral (
    select jsonb_agg(jsonb_build_object(
             'presentacion', pre.nombre,
             'monto_centavos', coalesce(propio.monto_centavos, compartido.monto_centavos),
             'compartido', propio.monto_centavos is null)
           order by pre.orden, pre.id) as lista,
           count(coalesce(propio.monto_centavos, compartido.monto_centavos)) as con_precio
      from public.presentaciones pre
      left join public.precios propio
        on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
      left join public.precios compartido
        on compartido.presentacion_id = pre.id and compartido.producto_id is null and compartido.activo
     where pre.categoria_id = c.id and pre.activo
       and not exists (
         select 1 from public.formas_apagadas fa
          where fa.producto_id = p.id and fa.presentacion_id = pre.id and fa.activo)
  ) vigentes
 where c.visible and c.activo and vigentes.con_precio > 0
   -- El local principal. Con un segundo local se suma el filtro por dominio.
   and c.local_id = (select l.id from public.locales l order by l.fecha_creacion, l.id limit 1);

revoke all on table public.menu_publico from anon, authenticated;
grant select on table public.menu_publico to anon, authenticated;

-- Las formas sin precio de un producto que se vende en otra quedan apagadas.
insert into public.formas_apagadas (local_id, producto_id, presentacion_id)
select p.local_id, p.id, pre.id
  from public.productos p
  join public.presentaciones pre on pre.categoria_id = p.categoria_id and pre.activo
 where p.activo
   and not exists (select 1 from public.precios x
                    where x.presentacion_id = pre.id and x.activo
                      and (x.producto_id = p.id or x.producto_id is null))
   and public.tiene_precio(p.id)
on conflict on constraint formas_apagadas_unicas do nothing;

-- 20261128160000_precio_del_menu_al_cobrar

-- Revision de Reportes (pedido 129): cada renglon de una venta guarda el precio que tenia el menu
-- para ese producto en esa forma al guardarse. Lo que se dejo de cobrar compara un precio bajado a
-- mano contra ese precio, y no contra el de hoy: un aumento posterior ya no agranda lo bajado. Las
-- ventas de antes, sin ese precio, siguen comparandose con el menu de hoy.

-- 1. El precio del menu de cada renglon. Nulo en las surtidas, en lo que no tiene producto y en lo
--    cargado antes de esta migracion.
alter table public.renglones_de_venta
  add column if not exists precio_menu_centavos bigint
    check (precio_menu_centavos is null or precio_menu_centavos > 0);

-- 2. Lo anota la base al guardar cada renglon, venga del mostrador, de una venta a mano o de una
--    edicion: el precio propio del producto en esa forma o, si no tiene, el de la categoria.
create or replace function public.ventas_anotar_precio_del_menu()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.precio_menu_centavos is null and new.producto_id is not null
     and new.presentacion_id is not null then
    select coalesce(propio.monto_centavos, comun.monto_centavos)
      into new.precio_menu_centavos
      from public.presentaciones pre
      left join public.precios propio
        on propio.presentacion_id = pre.id and propio.producto_id = new.producto_id and propio.activo
      left join public.precios comun
        on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
     where pre.id = new.presentacion_id;
  end if;
  return new;
end
$$;

revoke all on function public.ventas_anotar_precio_del_menu() from public, anon, authenticated;

drop trigger if exists anotar_precio_del_menu on public.renglones_de_venta;
create trigger anotar_precio_del_menu before insert on public.renglones_de_venta
  for each row execute function public.ventas_anotar_precio_del_menu();

-- 3. Lo que se dejo de cobrar: lo bajado contra el precio del menu al cobrar; sin el, el de hoy.
create or replace function public.reporte_lo_que_no_se_cobro(desde date, hasta date)
returns table (
  venta_id uuid, fecha date, cerrada_en timestamptz, persona text, total_centavos bigint,
  descuento_centavos bigint, motivo_descuento text, bajado_centavos bigint, motivo_precio text,
  anulada boolean, anulada_por text, motivo_anulacion text,
  editada boolean, editada_por text, motivo_edicion text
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
    with ve as (
      select v.* from public.ventas v
       where v.local_id = public.local_del_usuario() and v.estado = 'cerrada'
         and v.fecha between desde and hasta
    ), con_menu as (
      select r.venta_id la_venta, r.cantidad, r.precio_unitario_centavos precio,
             coalesce(r.precio_menu_centavos,
                      (select coalesce(propio.monto_centavos, comun.monto_centavos)
                         from public.productos pr
                         join public.presentaciones pre on pre.id = r.presentacion_id and pre.activo
                         left join public.precios propio
                           on propio.presentacion_id = pre.id and propio.producto_id = pr.id
                          and propio.activo
                         left join public.precios comun
                           on comun.presentacion_id = pre.id and comun.producto_id is null
                          and comun.activo
                        where pr.id = r.producto_id and pr.activo)) menu
        from public.renglones_de_venta r
        join ve on ve.id = r.venta_id
       where r.precio_cambiado
    ), bajados as (
      select m.la_venta, sum(round(m.cantidad * (m.menu - m.precio)))::bigint bajado
        from con_menu m
       where m.menu > m.precio
       group by m.la_venta
    )
    select ve.id, ve.fecha, ve.cerrada_en, cobro.nombre, ve.total_centavos::bigint,
           (case when ve.anulado then 0 else ve.descuento_centavos end)::bigint, ve.motivo_descuento,
           (case when ve.anulado then 0 else coalesce(b.bajado, 0) end)::bigint, ve.motivo_precio,
           ve.anulado, anulo.nombre, ve.motivo_anulacion, ve.editada, edito.nombre, ve.motivo_edicion
      from ve
      left join bajados b on b.la_venta = ve.id
      left join public.perfiles cobro on cobro.id = ve.creado_por
      left join public.perfiles anulo on anulo.id = ve.anulado_por
      left join public.perfiles edito on edito.id = ve.editada_por
     where ve.anulado or ve.editada or ve.descuento_centavos > 0 or coalesce(b.bajado, 0) > 0
     order by ve.fecha desc, ve.cerrada_en desc nulls last, ve.id;
end
$$;

-- 20261128170000_cambio_de_costo_de_receta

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

-- Lo que encontro la verificacion de Costos (pedido 147, hallazgos 30 a 33): el contenido de una
-- forma con compras no cambia; la receta del producto recuerda si rinde en gramos o en unidades,
-- segun las formas que el producto vendia al guardarla; y editar una venta conserva el costo que
-- guardo cada renglon que sigue con el mismo producto y la misma forma.

-- 30. La compra se lee con el contenido de su forma: cambiarlo reescribiria lo ya comprado.
create or replace function public.formas_de_compra_reglas()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not exists (select 1 from public.insumos i
                  where i.id = new.insumo_id and i.local_id = new.local_id) then
    raise exception 'Ese insumo no esta disponible' using errcode = 'PI301';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.insumos i
                                       where i.id = new.insumo_id and i.activo) then
    raise exception 'Reactiva primero el insumo' using errcode = 'PI302';
  end if;
  if tg_op = 'UPDATE' and new.contenido is distinct from old.contenido
     and exists (select 1 from public.renglones_de_compra r where r.forma_de_compra_id = new.id) then
    raise exception 'Esa forma ya tiene compras: no cambia su contenido' using errcode = 'PI306';
  end if;
  return new;
end;
$function$;

-- 31 y 32. En que rinde la receta del producto: en gramos si el producto vende solo por peso,
-- en unidades si vende alguna forma por unidad; nulo si ninguna forma tiene medida en el Menu.
alter table public.recetas add column if not exists rinde_en_gramos boolean;

create or replace function public.recetas_rinde_en_gramos(el_producto uuid)
 returns boolean
 language sql
 stable
 set search_path to ''
as $function$
  select case when bool_or(pr.unidades is not null) then false
              when bool_or(pr.gramos is not null) then true end
    from public.productos p
    join public.presentaciones pr on pr.categoria_id = p.categoria_id and pr.activo
   where p.id = el_producto and not public.forma_apagada(p.id, pr.id);
$function$;
revoke all on function public.recetas_rinde_en_gramos(uuid) from public, anon, authenticated;

-- Se anota al guardarla (recetas_guardar siempre escribe el rinde), no cuando cambia el Menu:
-- asi una tanda cargada en gramos no pasa a leerse en unidades.
create or replace function public.recetas_anotar_rinde()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if new.presentacion_id is null then
    new.rinde_en_gramos := public.recetas_rinde_en_gramos(new.producto_id);
  else
    new.rinde_en_gramos := null;
  end if;
  return new;
end;
$function$;
revoke all on function public.recetas_anotar_rinde() from public, anon, authenticated;

drop trigger if exists anotar_rinde on public.recetas;
create trigger anotar_rinde before insert or update of rinde, desperdicio_porcentaje
  on public.recetas for each row execute function public.recetas_anotar_rinde();

-- Las recetas que ya estaban, con las formas que vende hoy cada producto.
update public.recetas r set rinde_en_gramos = public.recetas_rinde_en_gramos(r.producto_id)
 where r.presentacion_id is null;

-- La receta del producto vale para las formas de su misma medida: por unidad si rinde en
-- unidades, por peso si rinde en gramos. Sin anotar, la decide lo que vende hoy el producto.
create or replace function public.costos_de_productos_del_local(el_local uuid)
 returns table(producto_id uuid, presentacion_id uuid, costo_centavos bigint, estado text)
 language sql
 stable security definer
 set search_path to ''
as $function$
  with insumo_costo as (
    select c.insumo_id, c.costo_por_unidad from public.costo_de_insumos() c
  ), receta_costo as (
    select r.id, r.producto_id, r.presentacion_id, r.rinde_en_gramos,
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
      select coalesce(base.rinde_en_gramos, public.recetas_rinde_en_gramos(p.id), false)
               as en_gramos
    ) rinde
    cross join lateral (
      select case
               when pr.unidades is not null and not rinde.en_gramos then pr.unidades
               when pr.unidades is null and pr.gramos is not null and rinde.en_gramos then pr.gramos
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
   where p.local_id = el_local and p.activo and not public.forma_apagada(p.id, pr.id);
$function$;

-- 33. Editar una venta vuelve a cargar sus renglones: los que siguen con el mismo producto y la
-- misma forma conservan el costo que guardaron. ventas_editar los deja anotados para el
-- disparador, solo durante la transaccion y atados a esa venta.
create or replace function public.renglones_de_venta_costo()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  anteriores jsonb := nullif(current_setting('manteca.costos_de_la_venta', true), '')::jsonb;
begin
  if new.costo_unitario_centavos is null and anteriores ->> 'venta' = new.venta_id::text then
    new.costo_unitario_centavos :=
      (anteriores -> 'costos' ->> (new.producto_id::text || '|' || new.presentacion_id::text))::bigint;
  end if;
  if new.costo_unitario_centavos is null and new.producto_id is not null
     and new.presentacion_id is not null then
    select c.costo_centavos into new.costo_unitario_centavos
      from public.costos_de_productos_del_local(new.local_id) c
     where c.producto_id = new.producto_id and c.presentacion_id = new.presentacion_id
       and c.estado = 'ok';
  end if;
  return new;
end;
$function$;

create or replace function public.ventas_costos_anteriores(la_venta uuid)
 returns jsonb
 language sql
 stable
 set search_path to ''
as $function$
  select jsonb_build_object('venta', la_venta, 'costos', coalesce(jsonb_object_agg(
           r.producto_id::text || '|' || r.presentacion_id::text, r.costo_unitario_centavos), '{}'))
    from public.renglones_de_venta r
   where r.venta_id = la_venta and r.producto_id is not null
     and r.costo_unitario_centavos is not null;
$function$;
revoke all on function public.ventas_costos_anteriores(uuid) from public, anon, authenticated;

create or replace function public.ventas_editar(la_venta uuid, datos jsonb, el_motivo text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  el_local uuid := public.local_del_usuario();
  v public.ventas;
  antes jsonb;
  el_tipo uuid;
  el_total bigint;
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para editar ventas' using errcode = '42501';
  end if;
  select * into v from public.ventas x where x.id = la_venta and x.local_id = el_local for update;
  perform public.ventas_controlar_edicion(v, el_motivo);
  antes := public.ventas_como_esta(la_venta);
  el_tipo := public.ventas_tipo_del_mostrador(el_local, datos);
  el_total := public.ventas_validar_mostrador(el_local, datos);
  perform set_config('manteca.costos_de_la_venta',
                     public.ventas_costos_anteriores(la_venta)::text, true);
  delete from public.pagos_de_venta where venta_id = la_venta;
  delete from public.renglones_de_venta where venta_id = la_venta;
  perform public.ventas_poner_renglones(la_venta, el_local, datos);
  perform set_config('manteca.costos_de_la_venta', '', true);
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  select el_local, la_venta, (p ->> 'medio')::public.medio_de_caja, (p ->> 'monto_centavos')::bigint
    from jsonb_array_elements(datos -> 'pagos') p;
  update public.ventas
     set total_centavos = el_total, canal_id = el_tipo, editada = true,
         motivo_edicion = trim(el_motivo), editada_por = auth.uid(), fecha_edicion = now()
   where id = la_venta;
  perform public.ventas_anotar_descuento(la_venta, el_local, datos);
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues, motivo)
  values (el_local, auth.uid(), 'ventas', la_venta::text, 'cambio', antes,
          public.ventas_como_esta(la_venta), trim(el_motivo));
  return jsonb_build_object('id', la_venta, 'total_centavos', el_total);
end
$function$;

-- 20261129180000_busqueda_de_gastos
-- El buscador de Pagados encuentra un gasto por su descripcion o su comprobante, con o sin
-- tildes (Santiago, 2026-11-29, pedido 173). Como en insumos y proveedores, la base guarda ese
-- texto sin tildes y en minuscula; la auditoria no lo cuenta como un dato aparte.
alter table public.gastos add column if not exists busqueda text generated always as (
  lower(translate(coalesce(descripcion, '') || ' ' || coalesce(comprobante, ''),
    'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'))
) stored;

drop trigger if exists auditar on public.gastos;
create trigger auditar after insert or update on public.gastos
  for each row execute function public.auditar('anulado_por', 'fecha_anulacion', 'busqueda');

-- 20261129181000_volver_a_por_pagar
-- Lo quitado con "No se paga" vuelve a por pagar (Santiago, 2026-11-29, pedido 172): el pago
-- de un fijo quitado por error no se podia volver a cargar como fijo. Solo el admin, y no lo de
-- una compra, que se vuelve a cargar con lo que vino.
create or replace function public.reglas_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fijo public.gastos_recurrentes;
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if tg_op = 'UPDATE' then
    if old.anulado then
      -- Lo quitado vuelve a por pagar solo con gastos_volver_a_por_pagar (pedido 172).
      if coalesce(current_setting('manteca.volviendo_a_por_pagar', true), '') = 'si'
         and not new.anulado then
        return new;
      end if;
      raise exception 'Lo anulado no se cambia' using errcode = 'PG204';
    end if;
    if old.compra_id is not null
       and (new.anulado or new.monto_centavos <> old.monto_centavos)
       and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si' then
      raise exception 'Es lo por pagar de una compra: se anula la compra' using errcode = 'PG212';
    end if;
    if new.anulado then
      if coalesce(trim(new.motivo_anulacion), '') = '' then
        raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
      end if;
      if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
        raise exception 'Ya esta pagado: se anula el pago' using errcode = 'PG210';
      end if;
      new.anulado_por := (select auth.uid());
      new.fecha_anulacion := now();
    end if;
    return new;
  end if;
  if new.recurrente_id is null then
    if new.medio_de_pago is not null then
      perform public.gastos_exigir_medio(new.medio_de_pago::text, null);
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, null);
    return new;
  end if;
  select * into fijo from public.gastos_recurrentes r
   where r.id = new.recurrente_id and r.local_id = new.local_id;
  if not found or ((select auth.uid()) is not null and not (
       fijo.activo and new.vencimiento > hoy
       and new.vencimiento >= coalesce(fijo.generar_desde, fijo.primer_vencimiento)
       and public.es_vencimiento_del_fijo(fijo.primer_vencimiento, fijo.frecuencia,
                                          new.vencimiento))) then
    raise exception 'Esa fecha no es un proximo pago del fijo' using errcode = 'PG211';
  end if;
  new.categoria_id := fijo.categoria_id;
  new.proveedor_id := fijo.proveedor_id;
  new.descripcion := fijo.descripcion;
  new.monto_centavos := fijo.monto_centavos;
  new.medio_de_pago := fijo.medio_de_pago;
  return new;
end
$$;

create or replace function public.gastos_volver_a_por_pagar(el_por_pagar uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  fila public.gastos_por_pagar;
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para cambiar los gastos' using errcode = '42501';
  end if;
  select * into fila from public.gastos_por_pagar p
   where p.id = el_por_pagar and p.local_id = public.local_del_usuario();
  if not found or not fila.anulado then
    raise exception 'Eso no esta quitado' using errcode = 'PG214';
  end if;
  if fila.compra_id is not null then
    raise exception 'Lo de una compra se vuelve a cargar con lo que vino' using errcode = 'PG215';
  end if;
  perform set_config('manteca.volviendo_a_por_pagar', 'si', true);
  update public.gastos_por_pagar
     set anulado = false, motivo_anulacion = null, anulado_por = null, fecha_anulacion = null
   where id = el_por_pagar;
  perform set_config('manteca.volviendo_a_por_pagar', '', true);
end
$$;

revoke all on function public.gastos_volver_a_por_pagar(uuid) from public, anon;
grant execute on function public.gastos_volver_a_por_pagar(uuid) to authenticated;

-- Lo por pagar se puede editar (Santiago, 2026-11-30, pedido 185). De un fijo, solo el monto, la
-- descripcion y el medio de ese pago; de una compra, no lo que sale de lo que vino; y lo pagado
-- se corrige en su pago. El alta y los cambios ya quedan en la auditoria.

create or replace function public.reglas_de_edicion_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Los procesos y las compras tienen sus propias reglas.
  if (select auth.uid()) is null
     or coalesce(current_setting('manteca.desde_compras', true), '') = 'si' then
    return new;
  end if;
  if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
    raise exception 'Ya esta pagado: se corrige el pago' using errcode = 'PG216';
  end if;
  -- Con otra fecha, el proceso volveria a cargar el vencimiento original del fijo.
  if old.recurrente_id is not null
     and (new.vencimiento <> old.vencimiento or new.categoria_id <> old.categoria_id
          or new.proveedor_id is distinct from old.proveedor_id) then
    raise exception 'La fecha, la categoria y el proveedor son los del fijo'
      using errcode = 'PG217';
  end if;
  if new.categoria_id <> old.categoria_id
     or new.proveedor_id is distinct from old.proveedor_id then
    if old.compra_id is not null then
      raise exception 'Es lo por pagar de una compra: se anula la compra' using errcode = 'PG212';
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, old.proveedor_id);
  end if;
  if new.medio_de_pago is not null and new.medio_de_pago is distinct from old.medio_de_pago then
    perform public.gastos_exigir_medio(new.medio_de_pago::text, old.medio_de_pago::text);
  end if;
  return new;
end
$$;

revoke all on function public.reglas_de_edicion_de_por_pagar() from public, anon, authenticated;

-- Corre despues de "reglas" (orden alfabetico), que ya frena lo anulado.
drop trigger if exists reglas_de_edicion on public.gastos_por_pagar;
create trigger reglas_de_edicion before update on public.gastos_por_pagar
  for each row when (
    (old.vencimiento, old.categoria_id, old.monto_centavos, old.descripcion, old.proveedor_id,
     old.medio_de_pago) is distinct from
    (new.vencimiento, new.categoria_id, new.monto_centavos, new.descripcion, new.proveedor_id,
     new.medio_de_pago))
  execute function public.reglas_de_edicion_de_por_pagar();

grant update (vencimiento, categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago)
  on table public.gastos_por_pagar to authenticated;

-- Lo que vino se edita (Santiago, 2026-11-30, pedido 190): la version anterior queda anulada y la
-- nueva toma su lugar. Por pagar, lo que se debe sigue a lo que vino; ya pagada, lo pagado no cambia
-- solo y la diferencia se nombra (a favor, perdida, devuelta, pagada o por pagar aparte). Agregar
-- que vino usa la misma regla: lo que falta ya no va solo a otros cargos.

alter table public.compras
  add column if not exists diferencia text check (diferencia in ('a_favor', 'perdida'));

-- Sin clave foranea a gastos: PostgREST veria dos caminos entre gastos y lo por pagar (este y
-- por_pagar_id) y dejaria de saber cual unir en las consultas que ya los unen. Lo escribe solo
-- compras_dejar_por_pagar, con el id del pago.
alter table public.gastos_por_pagar add column if not exists diferencia_de uuid;
create index if not exists gastos_por_pagar_diferencia_de
  on public.gastos_por_pagar (diferencia_de) where diferencia_de is not null;

-- Los articulos de la edicion: los que ya tenia la compra, aunque hoy no se le compren, o los que
-- hoy se le compran a ese proveedor.
create or replace function public.compras_controlar_edicion(c public.compras, renglones jsonb)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if jsonb_array_length(coalesce(renglones, '[]'::jsonb)) = 0 then
    raise exception 'La compra necesita al menos un renglon' using errcode = 'PU303';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where not exists (select 1 from public.renglones_de_compra r
                                 where r.compra_id = c.id
                                   and r.forma_de_compra_id = (e ->> 'forma_de_compra_id')::uuid)
                and not exists (select 1 from public.formas_de_compra f
                                  join public.proveedores_de_formas pf
                                    on pf.forma_de_compra_id = f.id
                                 where f.id = (e ->> 'forma_de_compra_id')::uuid
                                   and f.local_id = c.local_id and f.activo
                                   and pf.proveedor_id = c.proveedor_id and pf.activo)) then
    raise exception 'Esa forma de compra no es de este proveedor' using errcode = 'PU304';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where coalesce((e ->> 'cantidad')::numeric, 0) <= 0) then
    raise exception 'Cada renglon lleva una cantidad' using errcode = 'PU310';
  end if;
end;
$$;

-- Lo pedido sigue igual: el aviso de pedido incompleto compara lo que llego con lo pedido, y lo
-- pedido que se saca queda en cero.
create or replace function public.compras_copiar_renglones(la_vieja uuid, la_nueva uuid,
                                                           renglones jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := (select c.local_id from public.compras c where c.id = la_nueva);
begin
  perform public.compras_cargar_renglones(el_local, la_nueva, renglones);
  update public.renglones_de_compra n set cantidad_pedida = v.cantidad_pedida
    from public.renglones_de_compra v
   where n.compra_id = la_nueva and v.compra_id = la_vieja
     and v.forma_de_compra_id = n.forma_de_compra_id;
  insert into public.renglones_de_compra (local_id, compra_id, forma_de_compra_id, cantidad_pedida)
  select v.local_id, la_nueva, v.forma_de_compra_id, v.cantidad_pedida
    from public.renglones_de_compra v
   where v.compra_id = la_vieja and v.cantidad_pedida is not null
     and not exists (select 1 from public.renglones_de_compra n
                      where n.compra_id = la_nueva
                        and n.forma_de_compra_id = v.forma_de_compra_id);
end;
$$;

-- Me devolvieron la plata o ya se la pague: el pago dice lo que vino. Lo de la caja no se toca.
create or replace function public.compras_corregir_lo_pagado(g public.gastos, el_monto bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if g.cierre_id is not null or g.anotado_en_el_turno then
    raise exception 'Lo que pago la caja se corrige desde la caja' using errcode = 'PU314';
  end if;
  if el_monto <= 0 then
    raise exception 'El pago quedaria en cero' using errcode = 'PU316';
  end if;
  update public.gastos set monto_centavos = el_monto where id = g.id;
  -- Lo por pagar que pago dice lo mismo, por si se anula el pago y vuelve a quedar por pagar.
  update public.gastos_por_pagar set monto_centavos = el_monto where id = g.por_pagar_id;
end;
$$;

-- Vino de mas y se paga despues: un por pagar aparte, a ese proveedor, unido al pago.
create or replace function public.compras_dejar_por_pagar(g public.gastos, la_compra uuid,
                                                          el_monto bigint, vence text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
begin
  if coalesce(vence, '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Elegi cuando vence lo que falta pagar' using errcode = 'PU315';
  end if;
  select * into c from public.compras where id = la_compra;
  insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                       descripcion, proveedor_id, comprobante, diferencia_de)
  values (c.local_id, vence::date, public.compras_mercaderia(c.local_id), el_monto,
          'Diferencia de la compra' || coalesce(' ' || c.factura, ''), c.proveedor_id,
          c.factura, g.id);
end;
$$;

-- La diferencia entre lo pagado (mas lo pagado aparte) y lo que vino: se nombra o se resuelve.
create or replace function public.compras_resolver_diferencia(g public.gastos, la_compra uuid,
                                                              el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  como text := nullif(diferencia ->> 'como', '');
  saldo bigint;
begin
  -- Lo que quedo aparte y no se pago se vuelve a calcular.
  update public.gastos_por_pagar p set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where p.diferencia_de = g.id and not p.anulado
     and not exists (select 1 from public.gastos pa where pa.por_pagar_id = p.id and not pa.anulado);
  select g.monto_centavos + coalesce(sum(p.monto_centavos), 0) - el_valor into saldo
    from public.gastos_por_pagar p
   where p.diferencia_de = g.id and not p.anulado;
  if saldo = 0 then
    return;
  elsif saldo > 0 and como in ('a_favor', 'perdida') then
    update public.compras set diferencia = como where id = la_compra;
  elsif (saldo > 0 and como = 'devuelta') or (saldo < 0 and como = 'pagada') then
    perform public.compras_corregir_lo_pagado(g, g.monto_centavos - saldo);
  elsif saldo < 0 and como = 'por_pagar' then
    perform public.compras_dejar_por_pagar(g, la_compra, -saldo, diferencia ->> 'vencimiento');
  else
    raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
  end if;
end;
$$;

-- La nueva version toma el lugar de la vieja; sin pagar, lo que se debe es lo que vino.
create or replace function public.compras_ajustar_lo_pagado(c public.compras, la_nueva uuid,
                                                            el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.gastos;
begin
  if c.por_pagar_id is not null then
    update public.gastos_por_pagar set compra_id = la_nueva where id = c.por_pagar_id;
    select * into g from public.gastos where por_pagar_id = c.por_pagar_id and not anulado;
    if not found then
      update public.gastos_por_pagar set monto_centavos = el_valor where id = c.por_pagar_id;
      return;
    end if;
  else
    update public.gastos set compra_id = la_nueva where id = c.gasto_id and not anulado
    returning * into g;
    if not found then
      raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
    end if;
  end if;
  perform public.compras_resolver_diferencia(g, la_nueva, el_valor, diferencia);
end;
$$;

create or replace function public.compras_editar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  otros bigint := coalesce((datos ->> 'otros_cargos_centavos')::bigint, 0);
  c public.compras;
  la_nueva uuid;
  el_valor bigint;
begin
  perform public.compras_exigir_admin();
  la_nueva := public.compras_ya_cargada(el_local, datos);
  if la_nueva is not null then
    return la_nueva;
  end if;
  select * into c from public.compras
   where id = (datos ->> 'compra_id')::uuid and local_id = el_local
     and estado = 'recibida' and not anulado;
  if not found then
    raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
  end if;
  perform public.compras_controlar_edicion(c, datos -> 'renglones');
  update public.compras set anulado = true, motivo_anulacion = 'Se corrigió lo que vino',
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
  -- Con la fecha de carga de la vieja: el costo de cada insumo sigue saliendo del mismo orden.
  insert into public.compras (local_id, proveedor_id, estado, fecha, otros_cargos_centavos, factura,
                              gasto_id, por_pagar_id, clave, fecha_creacion)
  values (el_local, c.proveedor_id, 'recibida', c.fecha, otros, c.factura, c.gasto_id,
          c.por_pagar_id, nullif(datos ->> 'clave', '')::uuid, c.fecha_creacion)
  returning id into la_nueva;
  perform public.compras_copiar_renglones(c.id, la_nueva, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) + otros into el_valor
    from public.renglones_de_compra r where r.compra_id = la_nueva;
  if el_valor <= 0 then
    raise exception 'La compra no puede ser de cero' using errcode = 'PU305';
  end if;
  update public.compras set total_centavos = el_valor where id = la_nueva;
  perform set_config('manteca.desde_compras', 'si', true);
  perform public.compras_ajustar_lo_pagado(c, la_nueva, el_valor,
                                           coalesce(datos -> 'diferencia', '{}'::jsonb));
  perform set_config('manteca.desde_compras', '', true);
  return la_nueva;
end;
$$;

-- Agregar que vino: los otros cargos se escriben y la diferencia con lo pagado se nombra, como al
-- editar. Al pago de lo que quedo por pagar aparte no se le agrega: lo que vino esta en su compra.
create or replace function public.compras_desde_gasto(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_proveedor uuid := (datos ->> 'proveedor_id')::uuid;
  otros bigint := coalesce((datos ->> 'otros_cargos_centavos')::bigint, 0);
  g public.gastos;
  la_compra uuid;
  el_valor bigint;
begin
  perform public.compras_exigir_admin();
  la_compra := public.compras_ya_cargada(el_local, datos);
  if la_compra is not null then
    return la_compra;
  end if;
  select ga.* into g from public.gastos ga
   where ga.id = (datos ->> 'gasto_id')::uuid and ga.local_id = el_local
     and not ga.anulado and ga.compra_id is null
     and ga.categoria_id in (public.compras_mercaderia(el_local),
                             public.compras_categoria(el_local, 'Sin clasificar'))
     and not exists (select 1 from public.gastos_por_pagar p
                      where p.id = ga.por_pagar_id
                        and (p.compra_id is not null or p.diferencia_de is not null));
  if not found then
    raise exception 'Ese gasto no se puede detallar' using errcode = 'PU312';
  end if;
  perform public.compras_controlar(el_local, el_proveedor, datos -> 'renglones');
  insert into public.compras (local_id, proveedor_id, estado, fecha, otros_cargos_centavos, factura,
                              gasto_id, clave)
  values (el_local, el_proveedor, 'recibida', g.fecha, otros, nullif(trim(datos ->> 'factura'), ''),
          g.id, nullif(datos ->> 'clave', '')::uuid)
  returning id into la_compra;
  perform public.compras_cargar_renglones(el_local, la_compra, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) + otros into el_valor
    from public.renglones_de_compra r where r.compra_id = la_compra;
  if el_valor <= 0 then
    raise exception 'La compra no puede ser de cero' using errcode = 'PU305';
  end if;
  update public.compras set total_centavos = el_valor where id = la_compra;
  update public.gastos set categoria_id = public.compras_mercaderia(el_local),
         proveedor_id = el_proveedor, compra_id = la_compra
   where id = g.id
  returning * into g;
  perform set_config('manteca.desde_compras', 'si', true);
  perform public.compras_resolver_diferencia(g, la_compra, el_valor,
                                             coalesce(datos -> 'diferencia', '{}'::jsonb));
  perform set_config('manteca.desde_compras', '', true);
  return la_compra;
end;
$$;

revoke all on function public.compras_controlar_edicion(public.compras, jsonb)
  from public, anon, authenticated;
revoke all on function public.compras_copiar_renglones(uuid, uuid, jsonb)
  from public, anon, authenticated;
revoke all on function public.compras_corregir_lo_pagado(public.gastos, bigint)
  from public, anon, authenticated;
revoke all on function public.compras_dejar_por_pagar(public.gastos, uuid, bigint, text)
  from public, anon, authenticated;
revoke all on function public.compras_resolver_diferencia(public.gastos, uuid, bigint, jsonb)
  from public, anon, authenticated;
revoke all on function public.compras_ajustar_lo_pagado(public.compras, uuid, bigint, jsonb)
  from public, anon, authenticated;
revoke all on function public.compras_editar(jsonb) from public, anon;
grant execute on function public.compras_editar(jsonb) to authenticated;

-- Compras vuelve a ser una seccion (Santiago, 2026-11-30, pedido 199): una carga con uno o mas
-- proveedores deja una compra por proveedor, todas o ninguna. Lo cargado queda como lo pedido,
-- para que editarlo a menos avise que llego incompleto.

create or replace function public.compras_cargar_varias(datos jsonb)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  una jsonb;
  la_compra uuid;
  ids uuid[] := '{}';
begin
  perform public.compras_exigir_admin();
  if jsonb_typeof(datos -> 'compras') is distinct from 'array'
     or jsonb_array_length(datos -> 'compras') = 0 then
    raise exception 'Agrega al menos un proveedor' using errcode = 'PU317';
  end if;
  for una in select value from jsonb_array_elements(datos -> 'compras') loop
    -- Sin pedido: la compra se carga entera al pedirla.
    la_compra := public.compras_recibir(una - 'compra_id');
    update public.renglones_de_compra r set cantidad_pedida = r.cantidad
     where r.compra_id = la_compra and r.cantidad_pedida is null;
    ids := ids || la_compra;
  end loop;
  return ids;
end;
$$;

revoke all on function public.compras_cargar_varias(jsonb) from public, anon;
grant execute on function public.compras_cargar_varias(jsonb) to authenticated;

-- Compras (Santiago, 2026-11-30, pedido 199): al pedir todavia no hay factura; llega con la
-- mercaderia y se anota al editar la compra. compras_editar toma la factura si viene.

create or replace function public.compras_editar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  otros bigint := coalesce((datos ->> 'otros_cargos_centavos')::bigint, 0);
  c public.compras;
  la_nueva uuid;
  el_valor bigint;
  la_factura text;
begin
  perform public.compras_exigir_admin();
  la_nueva := public.compras_ya_cargada(el_local, datos);
  if la_nueva is not null then
    return la_nueva;
  end if;
  select * into c from public.compras
   where id = (datos ->> 'compra_id')::uuid and local_id = el_local
     and estado = 'recibida' and not anulado;
  if not found then
    raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
  end if;
  perform public.compras_controlar_edicion(c, datos -> 'renglones');
  -- La factura llega con la mercaderia: si viene, se anota; si no, queda la que tenia.
  la_factura := case when datos ? 'factura' then nullif(trim(datos ->> 'factura'), '')
                     else c.factura end;
  update public.compras set anulado = true, motivo_anulacion = 'Se corrigió lo que vino',
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
  -- Con la fecha de carga de la vieja: el costo de cada insumo sigue saliendo del mismo orden.
  insert into public.compras (local_id, proveedor_id, estado, fecha, otros_cargos_centavos, factura,
                              gasto_id, por_pagar_id, clave, fecha_creacion)
  values (el_local, c.proveedor_id, 'recibida', c.fecha, otros, la_factura, c.gasto_id,
          c.por_pagar_id, nullif(datos ->> 'clave', '')::uuid, c.fecha_creacion)
  returning id into la_nueva;
  perform public.compras_copiar_renglones(c.id, la_nueva, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) + otros into el_valor
    from public.renglones_de_compra r where r.compra_id = la_nueva;
  if el_valor <= 0 then
    raise exception 'La compra no puede ser de cero' using errcode = 'PU305';
  end if;
  update public.compras set total_centavos = el_valor where id = la_nueva;
  perform set_config('manteca.desde_compras', 'si', true);
  perform public.compras_ajustar_lo_pagado(c, la_nueva, el_valor,
                                           coalesce(datos -> 'diferencia', '{}'::jsonb));
  perform set_config('manteca.desde_compras', '', true);
  return la_nueva;
end;
$$;

-- ---- 20261210120000_factura_al_pagar.sql ----
-- El numero de factura al marcar como pago (Santiago, 2026-12-10, pedido 219): el pago guarda
-- el que se escribe en la ventana, y lo por pagar dice el que ya tenia para mostrarlo ahi.

create or replace function public.datos_del_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente public.gastos_por_pagar;
begin
  select * into pendiente from public.gastos_por_pagar p
   where p.id = new.por_pagar_id and p.local_id = new.local_id and not p.anulado;
  if not found then
    raise exception 'Eso ya no esta por pagar' using errcode = 'PG209';
  end if;
  new.categoria_id := pendiente.categoria_id;
  new.proveedor_id := pendiente.proveedor_id;
  new.descripcion := pendiente.descripcion;
  -- El numero de factura escrito al pagar manda; vacio, borra. Sin mandarlo, el que ya habia.
  new.comprobante := case when new.comprobante is null then pendiente.comprobante
                          else nullif(trim(new.comprobante), '') end;
  new.recurrente_id := pendiente.recurrente_id;
  new.vencimiento := null;
  new.cierre_id := null;
  -- El monto de una compra sale de lo que vino.
  if pendiente.compra_id is not null then
    new.monto_centavos := pendiente.monto_centavos;
  end if;
  return new;
end
$$;

-- Cambia lo que devuelve: se borra y se vuelve a crear, con sus permisos.
drop function if exists public.pagos_pendientes();
create function public.pagos_pendientes()
returns table (
  id uuid, vencimiento date, descripcion text, monto_centavos bigint,
  medio_de_pago public.medio_de_pago, recurrente_id uuid, categoria text, proveedor text,
  frecuencia public.frecuencia_de_gasto, compra_id uuid, comprobante text
)
language sql
stable
set search_path = ''
as $$
  select p.id, p.vencimiento, p.descripcion, p.monto_centavos, p.medio_de_pago, p.recurrente_id,
         c.nombre, pr.nombre, r.frecuencia, p.compra_id, p.comprobante
    from public.gastos_por_pagar p
    join public.categorias_de_gasto c on c.id = p.categoria_id
    left join public.proveedores pr on pr.id = p.proveedor_id
    left join public.gastos_recurrentes r on r.id = p.recurrente_id
   where not p.anulado
     and not exists (select 1 from public.gastos g where g.por_pagar_id = p.id and not g.anulado)
   order by p.vencimiento, p.id
$$;

revoke all on function public.pagos_pendientes() from public, anon;
grant execute on function public.pagos_pendientes() to authenticated;

-- El numero de factura al marcar como pago (Santiago, 2026-12-10, pedido 219): el pago guarda
-- el que se escribe en la ventana, y lo por pagar dice el que ya tenia para mostrarlo ahi.

create or replace function public.datos_del_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente public.gastos_por_pagar;
begin
  select * into pendiente from public.gastos_por_pagar p
   where p.id = new.por_pagar_id and p.local_id = new.local_id and not p.anulado;
  if not found then
    raise exception 'Eso ya no esta por pagar' using errcode = 'PG209';
  end if;
  new.categoria_id := pendiente.categoria_id;
  new.proveedor_id := pendiente.proveedor_id;
  new.descripcion := pendiente.descripcion;
  -- El numero de factura escrito al pagar manda; vacio, borra. Sin mandarlo, el que ya habia.
  new.comprobante := case when new.comprobante is null then pendiente.comprobante
                          else nullif(trim(new.comprobante), '') end;
  new.recurrente_id := pendiente.recurrente_id;
  new.vencimiento := null;
  new.cierre_id := null;
  -- El monto de una compra sale de lo que vino.
  if pendiente.compra_id is not null then
    new.monto_centavos := pendiente.monto_centavos;
  end if;
  return new;
end
$$;

-- Cambia lo que devuelve: se borra y se vuelve a crear, con sus permisos.
drop function if exists public.pagos_pendientes();
create function public.pagos_pendientes()
returns table (
  id uuid, vencimiento date, descripcion text, monto_centavos bigint,
  medio_de_pago public.medio_de_pago, recurrente_id uuid, categoria text, proveedor text,
  frecuencia public.frecuencia_de_gasto, compra_id uuid, comprobante text
)
language sql
stable
set search_path = ''
as $$
  select p.id, p.vencimiento, p.descripcion, p.monto_centavos, p.medio_de_pago, p.recurrente_id,
         c.nombre, pr.nombre, r.frecuencia, p.compra_id, p.comprobante
    from public.gastos_por_pagar p
    join public.categorias_de_gasto c on c.id = p.categoria_id
    left join public.proveedores pr on pr.id = p.proveedor_id
    left join public.gastos_recurrentes r on r.id = p.recurrente_id
   where not p.anulado
     and not exists (select 1 from public.gastos g where g.por_pagar_id = p.id and not g.anulado)
   order by p.vencimiento, p.id
$$;

revoke all on function public.pagos_pendientes() from public, anon;
grant execute on function public.pagos_pendientes() to authenticated;

-- Recargo sobre el costo en lugar de margen sobre el precio (Santiago, 2026-12-10, pedido 222):
-- costo $300 y precio $900 dan 200 %. Columnas nuevas, de arranque 186 % y 100 % (los
-- equivalentes de 65 % y 50 %); lo que ya habia se pasa a su recargo. Las de margen quedan sin uso.

alter table public.configuracion_de_costos
  add column if not exists recargo_objetivo_porcentaje integer not null default 186
    check (recargo_objetivo_porcentaje between 1 and 1000),
  add column if not exists recargo_minimo_porcentaje integer not null default 100
    check (recargo_minimo_porcentaje between 0 and 1000);

update public.configuracion_de_costos
   set recargo_objetivo_porcentaje = round(margen_objetivo_porcentaje * 100.0 / (100 - margen_objetivo_porcentaje)),
       recargo_minimo_porcentaje = round(margen_minimo_porcentaje * 100.0 / (100 - margen_minimo_porcentaje));

alter table public.configuracion_de_costos
  drop constraint if exists recargo_minimo_hasta_el_objetivo,
  add constraint recargo_minimo_hasta_el_objetivo
    check (recargo_minimo_porcentaje <= recargo_objetivo_porcentaje);

grant insert (recargo_objetivo_porcentaje, recargo_minimo_porcentaje)
  on table public.configuracion_de_costos to authenticated;
grant update (recargo_objetivo_porcentaje, recargo_minimo_porcentaje)
  on table public.configuracion_de_costos to authenticated;

-- Preparaciones (Santiago, 2026-12-10, pedido 221): una receta dentro de otra, como la crema
-- pastelera. Es un insumo marcado como preparacion, con sus renglones y lo que rinde en su
-- unidad (g, ml o unidad); su costo por unidad lo calcula costo_de_insumos() a partir de sus
-- insumos, y puede llevar otra preparacion sin llevarse a si misma.

alter table public.insumos add column if not exists es_preparacion boolean not null default false;
alter table public.insumos add column if not exists rinde_preparacion numeric(14, 3)
  check (rinde_preparacion is null or rinde_preparacion > 0);

create table if not exists public.renglones_de_preparacion (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locales (id),
  preparacion_id uuid not null references public.insumos (id),
  insumo_id uuid not null references public.insumos (id),
  -- En la unidad de uso del insumo.
  cantidad numeric(14, 3) not null check (cantidad > 0),
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now(),
  constraint renglones_de_preparacion_un_insumo unique (preparacion_id, insumo_id)
);

create index if not exists renglones_de_preparacion_local on public.renglones_de_preparacion (local_id);
create index if not exists renglones_de_preparacion_insumo on public.renglones_de_preparacion (insumo_id);

drop trigger if exists marcar_actualizacion on public.renglones_de_preparacion;
create trigger marcar_actualizacion before update on public.renglones_de_preparacion
  for each row execute function public.marcar_actualizacion();
drop trigger if exists auditar on public.renglones_de_preparacion;
create trigger auditar after insert or update on public.renglones_de_preparacion
  for each row execute function public.auditar();
alter table public.renglones_de_preparacion enable row level security;
revoke all on table public.renglones_de_preparacion from anon, authenticated;
grant select on table public.renglones_de_preparacion to authenticated;
drop policy if exists "renglones_de_preparacion: el admin activo ve lo de su local"
  on public.renglones_de_preparacion;
create policy "renglones_de_preparacion: el admin activo ve lo de su local"
  on public.renglones_de_preparacion for select to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

-- El costo de lo comprado, como estaba: de la ultima compra o del precio de referencia.
create or replace function public.costo_de_insumos_comprados()
returns table (insumo_id uuid, costo_por_unidad numeric, origen text, fecha_origen date)
language sql
stable
set search_path = ''
as $$
  select i.id,
         coalesce(ultima.costo, round(ref.precio_referencia_centavos / ref.contenido, 6)),
         case when ultima.costo is not null then 'compra'
              when ref.id is not null then 'referencia' end,
         ultima.fecha
    from public.insumos i
    left join lateral (
      select round(r.precio_unitario_centavos / f.contenido, 6) as costo, c.fecha
        from public.renglones_de_compra r
        join public.compras c on c.id = r.compra_id
        join public.formas_de_compra f on f.id = r.forma_de_compra_id
       where f.insumo_id = i.id and c.estado = 'recibida' and not c.anulado
         and r.precio_unitario_centavos > 0 and r.cantidad > 0
       order by c.fecha desc, c.fecha_creacion desc, r.fecha_creacion desc
       limit 1
    ) ultima on true
    left join lateral (
      select pf.id, pf.precio_referencia_centavos, f.contenido
        from public.proveedores_de_formas pf
        join public.formas_de_compra f on f.id = pf.forma_de_compra_id
        join public.proveedores p on p.id = pf.proveedor_id
       where f.insumo_id = i.id and f.activo and pf.activo and p.activo
         and pf.precio_referencia_centavos is not null
       order by pf.fecha_actualizacion desc, pf.fecha_creacion desc
       limit 1
    ) ref on true;
$$;

-- Lo comprado y, encima, las preparaciones: cada vuelta calcula las que ya tienen el costo de
-- todos sus renglones. Sin precio en algun renglon, la preparacion queda sin costo.
create or replace function public.costo_de_insumos()
returns table (insumo_id uuid, costo_por_unidad numeric, origen text, fecha_origen date)
language plpgsql
stable
set search_path = ''
as $$
declare
  costos jsonb;
  nuevos jsonb;
begin
  select coalesce(jsonb_object_agg(c.insumo_id::text, c.costo_por_unidad), '{}'::jsonb)
    into costos
    from public.costo_de_insumos_comprados() c
    join public.insumos i on i.id = c.insumo_id
   where not i.es_preparacion and c.costo_por_unidad is not null;
  for vuelta in 1..20 loop
    select jsonb_object_agg(listas.id::text, listas.costo)
      into nuevos
      from (select p.id,
                   round(sum(rr.cantidad * (costos ->> rr.insumo_id::text)::numeric)
                         / p.rinde_preparacion, 6) as costo
              from public.insumos p
              join public.renglones_de_preparacion rr on rr.preparacion_id = p.id and rr.activo
             where p.es_preparacion and not costos ? p.id::text
             group by p.id, p.rinde_preparacion
            having bool_and(costos ? rr.insumo_id::text)) listas;
    exit when nuevos is null;
    costos := costos || nuevos;
  end loop;
  return query
    select c.insumo_id,
           case when i.es_preparacion then (costos ->> i.id::text)::numeric else c.costo_por_unidad end,
           case when i.es_preparacion then
                  case when costos ? i.id::text then 'preparacion' end
                else c.origen end,
           case when i.es_preparacion then null else c.fecha_origen end
      from public.costo_de_insumos_comprados() c
      join public.insumos i on i.id = c.insumo_id;
end
$$;

-- Guarda la preparacion entera: el insumo que la representa y sus renglones.
create or replace function public.preparaciones_guardar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  la_preparacion uuid := nullif(datos ->> 'id', '')::uuid;
  renglones jsonb := coalesce(datos -> 'renglones', '[]'::jsonb);
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para hacer esto' using errcode = 'PK300';
  end if;
  if jsonb_array_length(renglones) = 0 then
    raise exception 'La receta necesita al menos un insumo' using errcode = 'PK304';
  end if;
  if (select count(*) <> count(distinct e ->> 'insumo_id') from jsonb_array_elements(renglones) e) then
    raise exception 'Un insumo esta dos veces en la receta' using errcode = 'PK303';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) e
              where not exists (select 1 from public.insumos i
                                 where i.id = (e ->> 'insumo_id')::uuid and i.local_id = el_local)) then
    raise exception 'Ese insumo no esta disponible' using errcode = 'PK301';
  end if;
  if la_preparacion is null then
    insert into public.insumos (local_id, nombre, unidad_de_uso, es_preparacion, rinde_preparacion)
    values (el_local, trim(datos ->> 'nombre'), (datos ->> 'unidad_de_uso')::public.unidad_de_uso,
            true, (datos ->> 'rinde')::numeric)
    returning id into la_preparacion;
  else
    update public.insumos
       set nombre = trim(datos ->> 'nombre'),
           unidad_de_uso = (datos ->> 'unidad_de_uso')::public.unidad_de_uso,
           rinde_preparacion = (datos ->> 'rinde')::numeric
     where id = la_preparacion and local_id = el_local and es_preparacion;
    if not found then
      raise exception 'Esa preparacion no esta disponible' using errcode = 'PK301';
    end if;
  end if;
  insert into public.renglones_de_preparacion (local_id, preparacion_id, insumo_id, cantidad)
  select el_local, la_preparacion, (e ->> 'insumo_id')::uuid, (e ->> 'cantidad')::numeric
    from jsonb_array_elements(renglones) e
  on conflict (preparacion_id, insumo_id)
  do update set cantidad = excluded.cantidad, activo = true;
  update public.renglones_de_preparacion set activo = false
   where preparacion_id = la_preparacion and activo
     and insumo_id not in (select (e ->> 'insumo_id')::uuid from jsonb_array_elements(renglones) e);
  -- Ninguna preparacion se lleva a si misma, ni directo ni a traves de otra.
  if exists (
    with recursive lleva(id) as (
      select rr.insumo_id from public.renglones_de_preparacion rr
       where rr.preparacion_id = la_preparacion and rr.activo
      union
      select rr.insumo_id from public.renglones_de_preparacion rr
        join lleva on rr.preparacion_id = lleva.id and rr.activo
    )
    select 1 from lleva where id = la_preparacion) then
    raise exception 'Una preparacion no puede llevarse a si misma' using errcode = 'PK306';
  end if;
  return la_preparacion;
end
$$;

revoke all on function public.costo_de_insumos_comprados() from public, anon;
grant execute on function public.costo_de_insumos_comprados() to authenticated;
revoke all on function public.costo_de_insumos() from public, anon;
grant execute on function public.costo_de_insumos() to authenticated;
revoke all on function public.preparaciones_guardar(jsonb) from public, anon;
grant execute on function public.preparaciones_guardar(jsonb) to authenticated;

-- 20261210150000_notas_de_credito
-- Notas de credito de proveedores (Santiago, 2026-12-10, pedido 220): una nota es un gasto de
-- Mercaderia en negativo, con su proveedor, que resta en el mes en que llega y deja saldo a
-- favor. El saldo se usa como parte del pago de algo por pagar a ese proveedor. Una compra
-- pagada que vino de menos se puede resolver con una nota por lo que falto.

alter table public.gastos add column if not exists es_nota_de_credito boolean not null default false;
alter table public.gastos add column if not exists credito_usado_centavos bigint not null default 0
  check (credito_usado_centavos >= 0);
alter table public.gastos add column if not exists nota_de_la_compra uuid references public.compras (id);
create index if not exists gastos_nota_de_la_compra on public.gastos (nota_de_la_compra);

alter table public.gastos drop constraint if exists gastos_monto_centavos_check;
alter table public.gastos drop constraint if exists gastos_monto_valido;
alter table public.gastos add constraint gastos_monto_valido
  check (monto_centavos > 0 or (es_nota_de_credito and monto_centavos < 0));

alter table public.compras drop constraint if exists compras_diferencia_check;
alter table public.compras add constraint compras_diferencia_check
  check (diferencia = any (array['a_favor', 'perdida', 'nota_de_credito']));

grant insert (credito_usado_centavos) on public.gastos to authenticated;

-- El saldo a favor de cada proveedor: lo de las notas menos lo ya usado al pagar.
create or replace function public.saldos_a_favor()
returns table (proveedor_id uuid, saldo_centavos bigint)
language sql
stable
set search_path = ''
as $$
  select g.proveedor_id,
         (sum(case when g.es_nota_de_credito then -g.monto_centavos else 0 end)
          - sum(g.credito_usado_centavos))::bigint
    from public.gastos g
   where g.proveedor_id is not null and not g.anulado
     and (g.es_nota_de_credito or g.credito_usado_centavos > 0)
   group by g.proveedor_id
  having sum(case when g.es_nota_de_credito then -g.monto_centavos else 0 end)
         - sum(g.credito_usado_centavos) > 0;
$$;

revoke all on function public.saldos_a_favor() from public, anon;
grant execute on function public.saldos_a_favor() to authenticated;

-- Lo usado al pagar sale del saldo de ese proveedor y no pasa del monto del pago.
create or replace function public.usar_saldo_a_favor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  saldo bigint;
begin
  if new.credito_usado_centavos = 0 then
    return new;
  end if;
  if new.proveedor_id is null or new.es_nota_de_credito
     or new.credito_usado_centavos > new.monto_centavos then
    raise exception 'Ese saldo a favor no se puede usar aca' using errcode = 'PG220';
  end if;
  select coalesce(sum(case when g.es_nota_de_credito then -g.monto_centavos else 0 end)
                  - sum(g.credito_usado_centavos), 0)
    into saldo
    from public.gastos g
   where g.proveedor_id = new.proveedor_id and g.local_id = new.local_id and not g.anulado;
  if new.credito_usado_centavos > saldo then
    raise exception 'No alcanza el saldo a favor' using errcode = 'PG221';
  end if;
  return new;
end
$$;

revoke all on function public.usar_saldo_a_favor() from public, anon, authenticated;
-- Corre despues de datos_del_por_pagar, que pone el proveedor del pago.
drop trigger if exists zz_usar_saldo_a_favor on public.gastos;
create trigger zz_usar_saldo_a_favor before insert on public.gastos
  for each row execute function public.usar_saldo_a_favor();

-- Inserta la nota: Mercaderia del local, en negativo, con el proveedor.
create or replace function public.notas_de_credito_anotar(el_local uuid, el_proveedor uuid,
  la_fecha date, el_monto bigint, el_comprobante text, la_compra uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  la_categoria uuid;
  la_nota uuid;
begin
  select c.id into la_categoria from public.categorias_de_gasto c
   where c.local_id = el_local and c.es_mercaderia and c.activo
   order by c.fecha_creacion limit 1;
  if la_categoria is null or el_monto is null or el_monto <= 0
     or not exists (select 1 from public.proveedores p
                     where p.id = el_proveedor and p.local_id = el_local) then
    raise exception 'Esa nota de credito no se puede cargar' using errcode = 'PG222';
  end if;
  insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion,
                             proveedor_id, medio_de_pago, comprobante, es_nota_de_credito,
                             nota_de_la_compra)
  values (el_local, la_fecha, la_categoria, -el_monto, 'Nota de crédito', el_proveedor, 'otro',
          nullif(trim(el_comprobante), ''), true, la_compra)
  returning id into la_nota;
  return la_nota;
end
$$;

revoke all on function public.notas_de_credito_anotar(uuid, uuid, date, bigint, text, uuid)
  from public, anon, authenticated;

create or replace function public.notas_de_credito_cargar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para hacer esto' using errcode = 'PK300';
  end if;
  return public.notas_de_credito_anotar(public.local_del_usuario(),
    (datos ->> 'proveedor_id')::uuid, (datos ->> 'fecha')::date,
    (datos ->> 'monto_centavos')::bigint, datos ->> 'comprobante', null);
end
$$;

revoke all on function public.notas_de_credito_cargar(jsonb) from public, anon;
grant execute on function public.notas_de_credito_cargar(jsonb) to authenticated;

-- Lo por pagar trae tambien el id del proveedor, para ofrecer su saldo al pagar.
drop function if exists public.pagos_pendientes();
create function public.pagos_pendientes()
returns table (
  id uuid, vencimiento date, descripcion text, monto_centavos bigint,
  medio_de_pago public.medio_de_pago, recurrente_id uuid, categoria text, proveedor text,
  frecuencia public.frecuencia_de_gasto, compra_id uuid, comprobante text, proveedor_id uuid
)
language sql
stable
set search_path = ''
as $$
  select p.id, p.vencimiento, p.descripcion, p.monto_centavos, p.medio_de_pago, p.recurrente_id,
         c.nombre, pr.nombre, r.frecuencia, p.compra_id, p.comprobante, p.proveedor_id
    from public.gastos_por_pagar p
    join public.categorias_de_gasto c on c.id = p.categoria_id
    left join public.proveedores pr on pr.id = p.proveedor_id
    left join public.gastos_recurrentes r on r.id = p.recurrente_id
   where not p.anulado
     and not exists (select 1 from public.gastos g where g.por_pagar_id = p.id and not g.anulado)
   order by p.vencimiento, p.id
$$;

revoke all on function public.pagos_pendientes() from public, anon;
grant execute on function public.pagos_pendientes() to authenticated;

-- Lo que vino de menos en una compra pagada: «Me dieron una nota de credito» (pedido 220).
create or replace function public.compras_resolver_diferencia(g public.gastos, la_compra uuid,
                                                              el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  como text := nullif(diferencia ->> 'como', '');
  saldo bigint;
begin
  -- La nota de credito de una version anterior de la compra se vuelve a calcular (pedido 220).
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select c.id from public.compras c where c.gasto_id = g.id);
  -- Lo que quedo aparte y no se pago se vuelve a calcular.
  update public.gastos_por_pagar p set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where p.diferencia_de = g.id and not p.anulado
     and not exists (select 1 from public.gastos pa where pa.por_pagar_id = p.id and not pa.anulado);
  select g.monto_centavos + coalesce(sum(p.monto_centavos), 0) - el_valor into saldo
    from public.gastos_por_pagar p
   where p.diferencia_de = g.id and not p.anulado;
  if saldo = 0 then
    return;
  elsif saldo > 0 and como in ('a_favor', 'perdida') then
    update public.compras set diferencia = como where id = la_compra;
  elsif saldo > 0 and como = 'nota_de_credito' then
    update public.compras set diferencia = como where id = la_compra;
    perform public.notas_de_credito_anotar(g.local_id, g.proveedor_id,
      (now() at time zone 'America/Argentina/Buenos_Aires')::date, saldo, null, la_compra);
  elsif (saldo > 0 and como = 'devuelta') or (saldo < 0 and como = 'pagada') then
    perform public.compras_corregir_lo_pagado(g, g.monto_centavos - saldo);
  elsif saldo < 0 and como = 'por_pagar' then
    perform public.compras_dejar_por_pagar(g, la_compra, -saldo, diferencia ->> 'vencimiento');
  else
    raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
  end if;
end;
$$;


-- ---- 20261217120000_costo_de_las_surtidas.sql ----
-- Facturas surtidas (Santiago, 2026-12-17, pedido 226): en el mostrador se cobra la cantidad sin
-- saber cuáles. El renglón surtido no tiene producto: su costo es el promedio del costo de esa
-- forma de venta (Docena, Media, Unidad) en los productos de la categoría que tienen costo. Los que
-- no tienen receta no cuentan; si ninguno tiene, queda sin costo, como un producto sin receta.
create or replace function public.renglones_de_venta_costo()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  anteriores jsonb := nullif(current_setting('manteca.costos_de_la_venta', true), '')::jsonb;
begin
  if new.costo_unitario_centavos is null and anteriores ->> 'venta' = new.venta_id::text then
    new.costo_unitario_centavos :=
      (anteriores -> 'costos' ->> (new.producto_id::text || '|' || new.presentacion_id::text))::bigint;
  end if;
  if new.costo_unitario_centavos is null and new.producto_id is not null
     and new.presentacion_id is not null then
    select c.costo_centavos into new.costo_unitario_centavos
      from public.costos_de_productos_del_local(new.local_id) c
     where c.producto_id = new.producto_id and c.presentacion_id = new.presentacion_id
       and c.estado = 'ok';
  end if;
  if new.costo_unitario_centavos is null and new.producto_id is null and new.surtida
     and new.presentacion_id is not null then
    select round(avg(c.costo_centavos))::bigint into new.costo_unitario_centavos
      from public.costos_de_productos_del_local(new.local_id) c
     where c.presentacion_id = new.presentacion_id and c.estado = 'ok';
  end if;
  return new;
end;
$function$;

-- ---- 20261217140000_pagar_deuda_a_proveedor.sql ----
-- Pagar la deuda a un proveedor (Santiago, 2026-12-17, pedido 227): varias cosas por pagar juntas o
-- un monto. Se reparte de lo mas viejo a lo mas nuevo; lo que no alcanza se paga en parte y lo que
-- falta queda por pagar aparte, con queda_de_pago (el pago parcial) y original_id (la primera de la
-- cadena, para decir «de $Y»). Sigue valiendo un pago por cada cosa por pagar.

alter table public.gastos_por_pagar
  -- Sin referencia a gastos: una segunda relacion entre las dos tablas rompe las lecturas que las
  -- unen (pagos:gastos).
  add column if not exists queda_de_pago uuid,
  add column if not exists original_id uuid references public.gastos_por_pagar (id);
create index if not exists gastos_por_pagar_queda_de_pago
  on public.gastos_por_pagar (queda_de_pago) where queda_de_pago is not null;

-- El monto de una compra sale de lo que vino, salvo al pagar la deuda en parte.
create or replace function public.datos_del_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente public.gastos_por_pagar;
begin
  select * into pendiente from public.gastos_por_pagar p
   where p.id = new.por_pagar_id and p.local_id = new.local_id and not p.anulado;
  if not found then
    raise exception 'Eso ya no esta por pagar' using errcode = 'PG209';
  end if;
  new.categoria_id := pendiente.categoria_id;
  new.proveedor_id := pendiente.proveedor_id;
  new.descripcion := pendiente.descripcion;
  new.comprobante := case when new.comprobante is null then pendiente.comprobante
                          else nullif(trim(new.comprobante), '') end;
  new.recurrente_id := pendiente.recurrente_id;
  new.vencimiento := null;
  new.cierre_id := null;
  if pendiente.compra_id is not null
     and coalesce(current_setting('manteca.pagando_deuda', true), '') <> 'si' then
    new.monto_centavos := pendiente.monto_centavos;
  end if;
  return new;
end
$$;

-- Un pago: si no cubre todo, deja lo que falta por pagar.
create or replace function public.proveedores_pagar_una(p public.gastos_por_pagar, monto bigint,
                                                        credito bigint, datos jsonb, la_clave uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pago uuid;
begin
  insert into public.gastos (local_id, por_pagar_id, categoria_id, fecha, monto_centavos,
                             medio_de_pago, comprobante, credito_usado_centavos, clave)
  values (p.local_id, p.id, p.categoria_id, (datos ->> 'fecha')::date, monto,
          (datos ->> 'medio_de_pago')::public.medio_de_pago, datos ->> 'comprobante', credito, la_clave)
  returning id into pago;
  if monto < p.monto_centavos then
    insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                         descripcion, proveedor_id, comprobante, medio_de_pago,
                                         diferencia_de, queda_de_pago, original_id)
    values (p.local_id, p.vencimiento, p.categoria_id, p.monto_centavos - monto, p.descripcion,
            p.proveedor_id, p.comprobante, p.medio_de_pago,
            case when p.compra_id is not null or p.diferencia_de is not null then pago end,
            pago, coalesce(p.original_id, p.id));
  end if;
end
$$;

create or replace function public.proveedores_pagar_deuda(datos jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  falta bigint := (datos ->> 'monto_centavos')::bigint;
  credito bigint := coalesce((datos ->> 'credito_centavos')::bigint, 0);
  la_clave uuid := (datos ->> 'clave')::uuid;
  elegidas public.gastos_por_pagar[];
  p public.gastos_por_pagar;
  monto bigint;
  usado bigint;
  pagos integer := 0;
begin
  perform public.compras_exigir_admin();
  if exists (select 1 from public.gastos g where g.local_id = el_local and g.clave = la_clave) then
    return 0;
  end if;
  select array_agg(x order by x.vencimiento, x.id) into elegidas
    from public.gastos_por_pagar x
   where x.id in (select (jsonb_array_elements_text(datos -> 'ids'))::uuid)
     and x.local_id = el_local and not x.anulado
     and x.proveedor_id = (datos ->> 'proveedor_id')::uuid
     and not exists (select 1 from public.gastos g where g.por_pagar_id = x.id and not g.anulado);
  if coalesce(array_length(elegidas, 1), 0) <> jsonb_array_length(datos -> 'ids') then
    raise exception 'Algo de lo elegido ya no esta por pagar' using errcode = 'PG231';
  end if;
  if falta is null or falta <= 0 or credito < 0 or credito > falta then
    raise exception 'El monto no es valido' using errcode = 'PG233';
  end if;
  if falta > (select sum(e.monto_centavos) from unnest(elegidas) e) then
    raise exception 'Se paga de mas' using errcode = 'PG230',
      detail = (select sum(e.monto_centavos) from unnest(elegidas) e)::text;
  end if;
  perform set_config('manteca.pagando_deuda', 'si', true);
  foreach p in array elegidas loop
    exit when falta = 0;
    monto := least(falta, p.monto_centavos);
    usado := least(credito, monto);
    perform public.proveedores_pagar_una(p, monto, usado, datos,
                                         case when pagos = 0 then la_clave else gen_random_uuid() end);
    falta := falta - monto;
    credito := credito - usado;
    pagos := pagos + 1;
  end loop;
  perform set_config('manteca.pagando_deuda', '', true);
  return pagos;
end
$$;

revoke all on function public.proveedores_pagar_una(public.gastos_por_pagar, bigint, bigint, jsonb,
                                                    uuid) from public, anon, authenticated;
revoke all on function public.proveedores_pagar_deuda(jsonb) from public, anon;
grant execute on function public.proveedores_pagar_deuda(jsonb) to authenticated;

-- Anular un pago parcial anula lo que quedo de el, y lo por pagar vuelve entero. Si eso ya se pago,
-- primero se anula ese pago.
create or replace function public.anular_lo_que_quedo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.gastos_por_pagar r join public.gastos g on g.por_pagar_id = r.id
              where r.queda_de_pago = new.id and not r.anulado and not g.anulado) then
    raise exception 'Primero anula el pago de lo que quedaba' using errcode = 'PG232';
  end if;
  update public.gastos_por_pagar r set anulado = true, motivo_anulacion = 'Se anuló el pago'
   where r.queda_de_pago = new.id and not r.anulado;
  return new;
end
$$;

revoke all on function public.anular_lo_que_quedo() from public, anon, authenticated;
drop trigger if exists anular_lo_que_quedo on public.gastos;
create trigger anular_lo_que_quedo before update on public.gastos
  for each row when (new.anulado and not old.anulado)
  execute function public.anular_lo_que_quedo();

-- Lo que falta de algo pagado en parte dice de cuanto era: «Faltan $X de $Y».
drop function if exists public.pagos_pendientes();
create function public.pagos_pendientes()
returns table (
  id uuid, vencimiento date, descripcion text, monto_centavos bigint,
  medio_de_pago public.medio_de_pago, recurrente_id uuid, categoria text, proveedor text,
  frecuencia public.frecuencia_de_gasto, compra_id uuid, comprobante text, proveedor_id uuid,
  original_centavos bigint
)
language sql
stable
set search_path = ''
as $$
  select p.id, p.vencimiento, p.descripcion, p.monto_centavos, p.medio_de_pago, p.recurrente_id,
         c.nombre, pr.nombre, r.frecuencia, p.compra_id, p.comprobante, p.proveedor_id,
         o.monto_centavos
    from public.gastos_por_pagar p
    join public.categorias_de_gasto c on c.id = p.categoria_id
    left join public.proveedores pr on pr.id = p.proveedor_id
    left join public.gastos_recurrentes r on r.id = p.recurrente_id
    left join public.gastos_por_pagar o on o.id = p.original_id
   where not p.anulado
     and not exists (select 1 from public.gastos g where g.por_pagar_id = p.id and not g.anulado)
   order by p.vencimiento, p.id
$$;

revoke all on function public.pagos_pendientes() from public, anon;
grant execute on function public.pagos_pendientes() to authenticated;

-- ---- 20261218120000_nota_de_credito_por_pagar.sql ----
-- Nota de credito en una compra por pagar (Santiago, 2026-12-18, pedido 229): si vino menos de lo
-- que dice la factura, lo que se debe queda como estaba y la diferencia es una nota de credito, a
-- favor del proveedor. Si vino mas, lo que se debe sube a lo que vino, como antes.

create or replace function public.compras_ajustar_por_pagar(c public.compras, la_nueva uuid,
                                                            el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.gastos_por_pagar;
  saldo bigint;
begin
  select * into p from public.gastos_por_pagar where id = c.por_pagar_id;
  -- La nota de una version anterior de la compra se vuelve a calcular.
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select x.id from public.compras x where x.por_pagar_id = p.id);
  saldo := p.monto_centavos - el_valor;
  if saldo < 0 then
    update public.gastos_por_pagar set monto_centavos = el_valor where id = p.id;
  elsif saldo > 0 then
    if coalesce(diferencia ->> 'como', '') <> 'nota_de_credito' then
      raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
    end if;
    update public.compras set diferencia = 'nota_de_credito' where id = la_nueva;
    perform public.notas_de_credito_anotar(p.local_id, p.proveedor_id,
      (now() at time zone 'America/Argentina/Buenos_Aires')::date, saldo, null, la_nueva);
  end if;
end;
$$;

revoke all on function public.compras_ajustar_por_pagar(public.compras, uuid, bigint, jsonb)
  from public, anon, authenticated;

create or replace function public.compras_ajustar_lo_pagado(c public.compras, la_nueva uuid,
                                                            el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.gastos;
begin
  if c.por_pagar_id is not null then
    update public.gastos_por_pagar set compra_id = la_nueva where id = c.por_pagar_id;
    select * into g from public.gastos where por_pagar_id = c.por_pagar_id and not anulado;
    if not found then
      perform public.compras_ajustar_por_pagar(c, la_nueva, el_valor, diferencia);
      return;
    end if;
  else
    update public.gastos set compra_id = la_nueva where id = c.gasto_id and not anulado
    returning * into g;
    if not found then
      raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
    end if;
  end if;
  perform public.compras_resolver_diferencia(g, la_nueva, el_valor, diferencia);
end;
$$;

-- ---- 20261218150000_pagar_solo_lo_que_vino.sql ----
-- Pagar solo lo que vino (Santiago, 2026-12-18, pedido 230): en una compra por pagar que vino de
-- menos, ademas de la nota de credito se puede elegir que lo que se debe baje a lo que vino.

create or replace function public.compras_ajustar_por_pagar(c public.compras, la_nueva uuid,
                                                            el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.gastos_por_pagar;
  saldo bigint;
  como text := coalesce(diferencia ->> 'como', '');
begin
  select * into p from public.gastos_por_pagar where id = c.por_pagar_id;
  -- La nota de una version anterior de la compra se vuelve a calcular.
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select x.id from public.compras x where x.por_pagar_id = p.id);
  saldo := p.monto_centavos - el_valor;
  if saldo < 0 or (saldo > 0 and como = 'pago_menos') then
    update public.gastos_por_pagar set monto_centavos = el_valor where id = p.id;
  elsif saldo > 0 then
    if como <> 'nota_de_credito' then
      raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
    end if;
    update public.compras set diferencia = 'nota_de_credito' where id = la_nueva;
    perform public.notas_de_credito_anotar(p.local_id, p.proveedor_id,
      (now() at time zone 'America/Argentina/Buenos_Aires')::date, saldo, null, la_nueva);
  end if;
end;
$$;

revoke all on function public.compras_ajustar_por_pagar(public.compras, uuid, bigint, jsonb)
  from public, anon, authenticated;

-- ---- 20261218170000_encargado_opera_el_local.sql ----
-- Pedido 231: el encargado opera el local. Lo que hacia solo el admin pasa a
-- es_encargado_o_admin(), salvo Reportes, Usuarios y los ajustes del sistema (horas,
-- tolerancia y diferencia grande de la caja, categorias de gasto, tipos de venta, recargos y
-- packaging). es_admin_activo() sigue siendo solo del admin: lo nuevo que la use queda cerrado.

create or replace function public.es_encargado_o_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol in ('encargado', 'admin') and activo
  )
$$;

-- Quien trabaja en el local: caja, encargado o admin, activo. Lo usa lo que ve la caja.
create or replace function public.trabaja_en_el_local()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol in ('caja', 'encargado', 'admin') and activo
  )
$$;

revoke all on function public.es_encargado_o_admin() from public, anon;
revoke all on function public.trabaja_en_el_local() from public, anon;
grant execute on function public.es_encargado_o_admin() to authenticated;
grant execute on function public.trabaja_en_el_local() to authenticated;

-- Policies: lo que veia, cargaba y cambiaba el admin, ahora tambien el encargado. Quedan solo
-- del admin: perfiles (editar), configuracion_de_caja (cambiar), configuracion_de_costos,
-- costos_de_presentacion, categorias_de_gasto y canales_de_venta (cargar y cambiar). La de
-- perfiles (ver) y la de ventas (anular) las rehace la migracion siguiente.

alter policy "auditoria: el admin activo ve la de su local" on public.auditoria
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "auditoria: el admin activo ve la de su local" on public.auditoria
  rename to "auditoria: el encargado o admin ve la de su local";

alter policy "aumentos: el admin activo ve los de su local" on public.aumentos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "aumentos: el admin activo ve los de su local" on public.aumentos
  rename to "aumentos: el encargado o admin ve los de su local";

alter policy "canales_de_venta: el admin activo ve los de su local" on public.canales_de_venta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "canales_de_venta: el admin activo ve los de su local" on public.canales_de_venta
  rename to "canales_de_venta: el encargado o admin ve los de su local";

alter policy "categorias: el admin activo ve las de su local" on public.categorias
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "categorias: el admin activo ve las de su local" on public.categorias
  rename to "categorias: el encargado o admin ve las de su local";

alter policy "categorias_de_gasto: el admin activo ve las de su local" on public.categorias_de_gasto
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "categorias_de_gasto: el admin activo ve las de su local" on public.categorias_de_gasto
  rename to "categorias_de_gasto: el encargado o admin ve las de su local";

alter policy "compras: el admin activo ve lo de su local" on public.compras
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "compras: el admin activo ve lo de su local" on public.compras
  rename to "compras: el encargado o admin ve lo de su local";

alter policy "configuracion_de_caja: el admin activo ve la de su local" on public.configuracion_de_caja
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "configuracion_de_caja: el admin activo ve la de su local" on public.configuracion_de_caja
  rename to "configuracion_de_caja: el encargado o admin ve la de su local";

alter policy "configuracion_de_costos: el admin activo ve lo de su local" on public.configuracion_de_costos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "configuracion_de_costos: el admin activo ve lo de su local" on public.configuracion_de_costos
  rename to "configuracion_de_costos: el encargado o admin ve lo de su local";

alter policy "controles: el admin activo ve los de su local" on public.controles_de_cierre
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "controles: el admin activo ve los de su local" on public.controles_de_cierre
  rename to "controles: el encargado o admin ve los de su local";

alter policy "costos_de_presentacion: el admin activo ve lo de su local" on public.costos_de_presentacion
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "costos_de_presentacion: el admin activo ve lo de su local" on public.costos_de_presentacion
  rename to "costos_de_presentacion: el encargado o admin ve lo de su local";

alter policy "dias sin abrir: el admin activo ve los de su local" on public.dias_sin_abrir
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "dias sin abrir: el admin activo ve los de su local" on public.dias_sin_abrir
  rename to "dias sin abrir: el encargado o admin ve los de su local";

alter policy "formas_apagadas: el admin activo ve las de su local" on public.formas_apagadas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "formas_apagadas: el admin activo ve las de su local" on public.formas_apagadas
  rename to "formas_apagadas: el encargado o admin ve las de su local";

alter policy "formas_de_compra: el admin activo ve las de su local" on public.formas_de_compra
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "formas_de_compra: el admin activo ve las de su local" on public.formas_de_compra
  rename to "formas_de_compra: el encargado o admin ve las de su local";

alter policy "formas_de_compra: el admin activo carga en su local" on public.formas_de_compra
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "formas_de_compra: el admin activo carga en su local" on public.formas_de_compra
  rename to "formas_de_compra: el encargado o admin carga en su local";

alter policy "formas_de_compra: el admin activo cambia las de su local" on public.formas_de_compra
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "formas_de_compra: el admin activo cambia las de su local" on public.formas_de_compra
  rename to "formas_de_compra: el encargado o admin cambia las de su local";

alter policy "gastos: el admin activo ve los de su local" on public.gastos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos: el admin activo ve los de su local" on public.gastos
  rename to "gastos: el encargado o admin ve los de su local";

alter policy "gastos: el admin activo carga en su local" on public.gastos
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos: el admin activo carga en su local" on public.gastos
  rename to "gastos: el encargado o admin carga en su local";

alter policy "gastos: el admin activo cambia los de su local" on public.gastos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos: el admin activo cambia los de su local" on public.gastos
  rename to "gastos: el encargado o admin cambia los de su local";

alter policy "gastos_por_pagar: el admin activo ve los de su local" on public.gastos_por_pagar
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_por_pagar: el admin activo ve los de su local" on public.gastos_por_pagar
  rename to "gastos_por_pagar: el encargado o admin ve los de su local";

alter policy "gastos_por_pagar: el admin activo carga en su local" on public.gastos_por_pagar
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_por_pagar: el admin activo carga en su local" on public.gastos_por_pagar
  rename to "gastos_por_pagar: el encargado o admin carga en su local";

alter policy "gastos_por_pagar: el admin activo cambia los de su local" on public.gastos_por_pagar
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_por_pagar: el admin activo cambia los de su local" on public.gastos_por_pagar
  rename to "gastos_por_pagar: el encargado o admin cambia los de su local";

alter policy "gastos_recurrentes: el admin activo ve los de su local" on public.gastos_recurrentes
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_recurrentes: el admin activo ve los de su local" on public.gastos_recurrentes
  rename to "gastos_recurrentes: el encargado o admin ve los de su local";

alter policy "gastos_recurrentes: el admin activo carga en su local" on public.gastos_recurrentes
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_recurrentes: el admin activo carga en su local" on public.gastos_recurrentes
  rename to "gastos_recurrentes: el encargado o admin carga en su local";

alter policy "gastos_recurrentes: el admin activo cambia los de su local" on public.gastos_recurrentes
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_recurrentes: el admin activo cambia los de su local" on public.gastos_recurrentes
  rename to "gastos_recurrentes: el encargado o admin cambia los de su local";

alter policy "insumos: el admin activo ve los de su local" on public.insumos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "insumos: el admin activo ve los de su local" on public.insumos
  rename to "insumos: el encargado o admin ve los de su local";

alter policy "insumos: el admin activo carga en su local" on public.insumos
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "insumos: el admin activo carga en su local" on public.insumos
  rename to "insumos: el encargado o admin carga en su local";

alter policy "insumos: el admin activo cambia los de su local" on public.insumos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "insumos: el admin activo cambia los de su local" on public.insumos
  rename to "insumos: el encargado o admin cambia los de su local";

alter policy "movimientos_de_caja: el admin ve los de su local" on public.movimientos_de_caja
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "movimientos_de_caja: el admin ve los de su local" on public.movimientos_de_caja
  rename to "movimientos_de_caja: el encargado o admin ve los de su local";

alter policy "pagos_de_venta: el admin activo ve los de su local" on public.pagos_de_venta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "pagos_de_venta: el admin activo ve los de su local" on public.pagos_de_venta
  rename to "pagos_de_venta: el encargado o admin ve los de su local";

alter policy "postergaciones: el admin activo ve las de su local" on public.postergaciones_de_cierre
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "postergaciones: el admin activo ve las de su local" on public.postergaciones_de_cierre
  rename to "postergaciones: el encargado o admin ve las de su local";

alter policy "precios: el admin activo ve los de su local" on public.precios
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "precios: el admin activo ve los de su local" on public.precios
  rename to "precios: el encargado o admin ve los de su local";

alter policy "presentaciones: el admin activo ve las de su local" on public.presentaciones
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "presentaciones: el admin activo ve las de su local" on public.presentaciones
  rename to "presentaciones: el encargado o admin ve las de su local";

alter policy "productos: el admin activo ve los de su local" on public.productos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "productos: el admin activo ve los de su local" on public.productos
  rename to "productos: el encargado o admin ve los de su local";

alter policy "proveedores: el admin activo ve los de su local" on public.proveedores
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores: el admin activo ve los de su local" on public.proveedores
  rename to "proveedores: el encargado o admin ve los de su local";

alter policy "proveedores: el admin activo carga en su local" on public.proveedores
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores: el admin activo carga en su local" on public.proveedores
  rename to "proveedores: el encargado o admin carga en su local";

alter policy "proveedores: el admin activo cambia los de su local" on public.proveedores
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores: el admin activo cambia los de su local" on public.proveedores
  rename to "proveedores: el encargado o admin cambia los de su local";

alter policy "proveedores_de_formas: el admin activo ve las de su local" on public.proveedores_de_formas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores_de_formas: el admin activo ve las de su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el encargado o admin ve las de su local";

alter policy "proveedores_de_formas: el admin activo carga en su local" on public.proveedores_de_formas
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores_de_formas: el admin activo carga en su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el encargado o admin carga en su local";

alter policy "proveedores_de_formas: el admin activo cambia las de su local" on public.proveedores_de_formas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores_de_formas: el admin activo cambia las de su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el encargado o admin cambia las de su local";

alter policy "recetas: el admin activo ve lo de su local" on public.recetas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "recetas: el admin activo ve lo de su local" on public.recetas
  rename to "recetas: el encargado o admin ve lo de su local";

alter policy "renglones_de_compra: el admin activo ve lo de su local" on public.renglones_de_compra
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_compra: el admin activo ve lo de su local" on public.renglones_de_compra
  rename to "renglones_de_compra: el encargado o admin ve lo de su local";

alter policy "renglones_de_preparacion: el admin activo ve lo de su local" on public.renglones_de_preparacion
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_preparacion: el admin activo ve lo de su local" on public.renglones_de_preparacion
  rename to "renglones_de_preparacion: el encargado o admin ve lo de su local";

alter policy "renglones_de_receta: el admin activo ve lo de su local" on public.renglones_de_receta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_receta: el admin activo ve lo de su local" on public.renglones_de_receta
  rename to "renglones_de_receta: el encargado o admin ve lo de su local";

alter policy "renglones_de_venta: el admin activo ve los de su local" on public.renglones_de_venta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_venta: el admin activo ve los de su local" on public.renglones_de_venta
  rename to "renglones_de_venta: el encargado o admin ve los de su local";

alter policy "ventas: el admin activo ve las de su local" on public.ventas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "ventas: el admin activo ve las de su local" on public.ventas
  rename to "ventas: el encargado o admin ve las de su local";

alter policy "cierres_de_caja: el admin activo revisa y anula los de su local" on public.cierres_de_caja
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "cierres_de_caja: el admin activo revisa y anula los de su local" on public.cierres_de_caja
  rename to "cierres_de_caja: el encargado o admin revisa y anula los de su local";


alter policy "locales: el admin activo ve su local" on public.locales
  using ((select public.es_encargado_o_admin()) and id = (select public.local_del_usuario()));
alter policy "locales: el admin activo ve su local" on public.locales
  rename to "locales: el encargado o admin ve su local";

alter policy "cierres_de_caja: el admin ve los de su local y caja los suyos" on public.cierres_de_caja
  using (((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
         or (cargado_por = (select auth.uid()) and (select public.es_caja_activa())));
alter policy "cierres_de_caja: el admin ve los de su local y caja los suyos" on public.cierres_de_caja
  rename to "cierres_de_caja: el encargado o admin ve los de su local y caja los suyos";

-- En storage.objects Supabase no deja alter policy (no somos duenos): se borra y se crea.
drop policy if exists "fotos-del-menu: el admin activo sube a su local" on storage.objects;
drop policy if exists "fotos-del-menu: el encargado o admin sube a su local" on storage.objects;
create policy "fotos-del-menu: el encargado o admin sube a su local" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos-del-menu'
    and (select public.es_encargado_o_admin())
    and (storage.foldername(name))[1] = (select public.local_del_usuario())::text
  );

-- Funciones: las que preguntaban por el admin pasan a preguntar por el encargado o el admin.
-- Se rehacen desde su definicion actual, cambiando solo esa pregunta (y el mensaje de
-- caja_anular_movimiento). Quedan solo del admin reportes_exigir_admin, ventas_borrar_canal
-- y ventas_ordenar_canales.
do $$
declare
  funcion regprocedure;
  definicion text;
begin
  foreach funcion in array array[
    'public.caja_anotar_movimiento(jsonb)',
    'public.caja_anular_movimiento(uuid, text)',
    'public.caja_categorias_de_gasto()',
    'public.caja_estado_del_turno(timestamptz)',
    'public.caja_movimientos_del_turno(date, smallint)',
    'public.caja_tipos_para_vender()',
    'public.catalogo_para_vender()',
    'public.cierres_con_resultado(date, date, uuid)',
    'public.cierres_controles(date, date)',
    'public.cierres_editar_caja(uuid, jsonb)',
    'public.cierres_exigir_quien_carga()',
    'public.cierres_fondos_anteriores(uuid[])',
    'public.cierres_marcar_sin_abrir(date, boolean)',
    'public.cierres_turnos_pendientes(date, date, timestamptz)',
    'public.compras_exigir_admin()',
    'public.costos_de_productos()',
    'public.gastos_volver_a_por_pagar(uuid)',
    'public.menu_exigir_admin()',
    'public.notas_de_credito_cargar(jsonb)',
    'public.preparaciones_guardar(jsonb)',
    'public.recetas_guardar(jsonb)',
    'public.recetas_usar_la_del_producto(uuid, uuid)',
    'public.ventas_armar(uuid, jsonb)',
    'public.ventas_controlar_edicion(public.ventas, text)',
    'public.ventas_editar(uuid, jsonb, text)',
    'public.ventas_guardar_mostrador(jsonb)',
    'public.ventas_por_armar()',
    'public.ventas_validar_manual(uuid, jsonb)'
  ]::regprocedure[] loop
    definicion := pg_get_functiondef(funcion);
    if position('public.es_admin_activo()' in definicion) = 0 then
      raise exception 'La funcion % ya no pregunta por el admin', funcion;
    end if;
    definicion := replace(definicion, 'public.es_admin_activo()', 'public.es_encargado_o_admin()');
    definicion := replace(definicion, 'Solo quien lo anoto o el admin puede anularlo',
                          'Solo quien lo anoto, el encargado o el admin puede anularlo');
    execute definicion;
  end loop;
end $$;

comment on function public.compras_exigir_admin() is
  'Desde el pedido 231 deja pasar al encargado y al admin: el nombre quedo de antes.';
comment on function public.menu_exigir_admin() is
  'Desde el pedido 231 deja pasar al encargado y al admin: el nombre quedo de antes.';

-- ---- 20261218171000_caja_ve_el_local.sql ----
-- Pedido 231: la caja ve las ventas, los cierres y lo que salio de la caja de todo el local
-- (se termina el conteo a ciegas), corrige una venta durante la primera hora (antes, 30
-- minutos) y anula las del mostrador de hoy hasta que su turno tiene cierre. Anular pasa por
-- una sola funcion, ventas_anular: nadie cambia una venta directo.

-- Nombres que 20261218170000 paso de los 63 bytes que guarda Postgres, y quedaron cortados.
alter policy "cierres_de_caja: el encargado o admin revisa y anula los de su local" on public.cierres_de_caja
  rename to "cierres_de_caja: el encargado o admin revisa y anula";
alter policy "proveedores_de_formas: el encargado o admin cambia las de su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el encargado o admin las cambia";
alter policy "renglones_de_preparacion: el encargado o admin ve lo de su local" on public.renglones_de_preparacion
  rename to "renglones_de_preparacion: el encargado o admin los ve";

-- Ventas, con sus pagos, sus renglones y sus tipos: las ve quien trabaja en el local.
drop policy "ventas: caja ve las de los ultimos 30 minutos" on public.ventas;
alter policy "ventas: el encargado o admin ve las de su local" on public.ventas
  using ((select public.trabaja_en_el_local()) and local_id = (select public.local_del_usuario()));
alter policy "ventas: el encargado o admin ve las de su local" on public.ventas
  rename to "ventas: quien trabaja en el local las ve";

drop policy "pagos_de_venta: caja ve los de los ultimos 30 minutos" on public.pagos_de_venta;
alter policy "pagos_de_venta: el encargado o admin ve los de su local" on public.pagos_de_venta
  using ((select public.trabaja_en_el_local()) and local_id = (select public.local_del_usuario()));
alter policy "pagos_de_venta: el encargado o admin ve los de su local" on public.pagos_de_venta
  rename to "pagos_de_venta: quien trabaja en el local los ve";

drop policy "renglones_de_venta: caja ve los de los ultimos 30 minutos" on public.renglones_de_venta;
alter policy "renglones_de_venta: el encargado o admin ve los de su local" on public.renglones_de_venta
  using ((select public.trabaja_en_el_local()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_venta: el encargado o admin ve los de su local" on public.renglones_de_venta
  rename to "renglones_de_venta: quien trabaja en el local los ve";

-- El costo de lo vendido no es de la caja: esa columna deja de leerse directo. La usa solo
-- renglones_cobrados, de los reportes: pide ser admin y filtra por su local, asi que puede
-- leerla con los permisos de la base.
revoke select on public.renglones_de_venta from authenticated;
grant select (id, local_id, venta_id, producto_id, presentacion_id, descripcion, surtida, cantidad,
  precio_unitario_centavos, precio_menu_centavos, precio_cambiado, subtotal_centavos,
  fecha_creacion, fecha_actualizacion) on public.renglones_de_venta to authenticated;
alter function public.renglones_cobrados(date, date) security definer;

alter policy "canales_de_venta: el encargado o admin ve los de su local" on public.canales_de_venta
  using ((select public.trabaja_en_el_local()) and local_id = (select public.local_del_usuario()));
alter policy "canales_de_venta: el encargado o admin ve los de su local" on public.canales_de_venta
  rename to "canales_de_venta: quien trabaja en el local los ve";

-- Cierres, con sus controles y sus postergaciones. Los retiros y los ingresos ya se ven con su
-- cierre.
alter policy "cierres_de_caja: el encargado o admin ve los de su local y caja los suyos" on public.cierres_de_caja
  using ((select public.trabaja_en_el_local()) and local_id = (select public.local_del_usuario()));
alter policy "cierres_de_caja: el encargado o admin ve los de su local y caja los suyos" on public.cierres_de_caja
  rename to "cierres_de_caja: quien trabaja en el local los ve";

drop policy "controles: caja activa ve los de sus cierres" on public.controles_de_cierre;
alter policy "controles: el encargado o admin ve los de su local" on public.controles_de_cierre
  using ((select public.trabaja_en_el_local()) and local_id = (select public.local_del_usuario()));
alter policy "controles: el encargado o admin ve los de su local" on public.controles_de_cierre
  rename to "controles: quien trabaja en el local los ve";

drop policy "postergaciones: caja activa ve las suyas" on public.postergaciones_de_cierre;
alter policy "postergaciones: el encargado o admin ve las de su local" on public.postergaciones_de_cierre
  using ((select public.trabaja_en_el_local()) and local_id = (select public.local_del_usuario()));
alter policy "postergaciones: el encargado o admin ve las de su local" on public.postergaciones_de_cierre
  rename to "postergaciones: quien trabaja en el local las ve";

-- De los gastos, la caja ve solo los que salieron de un cierre: los demas no son de la caja.
alter policy "gastos: caja ve los de sus cierres" on public.gastos
  using (
    cierre_id is not null
    and (select public.es_caja_activa())
    and local_id = (select public.local_del_usuario())
  );
alter policy "gastos: caja ve los de sus cierres" on public.gastos
  rename to "gastos: caja ve los de los cierres de su local";

-- Los nombres de quien vendio y de quien cargo cada cierre. Las cuentas que esperan su rol
-- (invitado) las ve solo el admin.
alter policy "perfiles: cada uno ve el suyo y el admin activo los de su local" on public.perfiles
  using (
    id = (select auth.uid())
    or (
      local_id = (select public.local_del_usuario())
      and (
        (select public.es_admin_activo())
        or ((select public.trabaja_en_el_local()) and rol <> 'invitado')
      )
    )
  );
alter policy "perfiles: cada uno ve el suyo y el admin activo los de su local" on public.perfiles
  rename to "perfiles: cada uno ve el suyo y quien trabaja, los de su local";

-- Las dos consultas de cierres saltean las policies: repiten la misma regla.
create or replace function public.cierres_con_resultado(desde date, hasta date, persona uuid default null)
returns table (id uuid, fecha date, turno smallint, cargado_por uuid, persona_nombre text,
  anulado boolean, motivo_anulacion text, comentario text, fondo_inicial_centavos bigint,
  efectivo_centavos bigint, credito_centavos bigint, debito_centavos bigint, qr_centavos bigint,
  transferencia_centavos bigint, queda_en_caja_centavos bigint, retiros_centavos bigint,
  gastos_centavos bigint, ingresos_centavos bigint, ventas_efectivo_centavos bigint,
  ventas_credito_centavos bigint, ventas_debito_centavos bigint, ventas_qr_centavos bigint,
  ventas_transferencia_centavos bigint, tolerancia_centavos bigint)
language plpgsql stable security definer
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
    and public.trabaja_en_el_local() and c.local_id = public.local_del_usuario()
  order by c.fecha desc, c.turno desc, c.fecha_creacion desc;
end
$$;

create or replace function public.cierres_controles(desde date, hasta date)
returns table (cierre_id uuid, canal_id uuid, tipo text, cantidad integer, total_centavos bigint,
  ventas_cantidad bigint, ventas_centavos bigint)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return query
  select k.cierre_id, k.canal_id, t.nombre, k.cantidad, k.total_centavos,
         count(v.id)::bigint, coalesce(sum(v.total_centavos), 0)::bigint
    from public.controles_de_cierre k
    join public.cierres_de_caja c on c.id = k.cierre_id
    join public.canales_de_venta t on t.id = k.canal_id
    left join public.ventas v on v.local_id = c.local_id and v.canal_id = k.canal_id
         and v.fecha = c.fecha and v.turno = c.turno and v.estado = 'cerrada' and not v.anulado
   where c.fecha between desde and hasta
     and public.trabaja_en_el_local() and c.local_id = public.local_del_usuario()
   group by k.cierre_id, k.canal_id, t.nombre, k.cantidad, k.total_centavos
   order by t.nombre;
end
$$;

-- La caja corrige una venta durante la primera hora; el encargado y el admin, siempre.
create or replace function public.ventas_controlar_edicion(v public.ventas, el_motivo text)
returns void
language plpgsql stable
set search_path = ''
as $$
begin
  if v.id is null then
    raise exception 'No encontramos esa venta' using errcode = 'PV316';
  elsif v.anulado then
    raise exception 'La venta esta anulada' using errcode = 'PV305';
  elsif v.origen = 'fudo' then
    raise exception 'Las ventas de Fudo no se editan' using errcode = 'PV317';
  elsif not public.es_encargado_o_admin()
        and (v.cerrada_en is null or v.cerrada_en < now() - interval '60 minutes') then
    raise exception 'Paso el tiempo para editarla' using errcode = 'PV318';
  elsif char_length(trim(coalesce(el_motivo, ''))) not between 3 and 300 then
    raise exception 'Falta el motivo' using errcode = 'PV319';
  end if;
end
$$;

-- Anular: el encargado y el admin, cualquiera de su local. La caja, las del mostrador de hoy y
-- hasta que el turno tiene cierre: despues cambiaria una cuenta que ya se cerro. El motivo, las
-- de Fudo y las ya anuladas los sigue controlando reglas_de_ventas.
create function public.ventas_anular(la_venta uuid, el_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventas;
begin
  if not public.trabaja_en_el_local() then
    raise exception 'No tenes permiso para anular ventas' using errcode = '42501';
  end if;
  select * into v from public.ventas x
   where x.id = la_venta and x.local_id = public.local_del_usuario()
     for update;
  if v.id is null then
    raise exception 'No encontramos esa venta' using errcode = 'PV316';
  end if;
  if not public.es_encargado_o_admin() then
    if v.origen <> 'mostrador'
       or v.fecha <> (now() at time zone 'America/Argentina/Buenos_Aires')::date then
      raise exception 'Solo se anulan las ventas de hoy del mostrador' using errcode = 'PV324';
    elsif public.caja_turno_con_cierre(v.local_id, v.fecha, v.turno) then
      raise exception 'El turno ya tiene su cierre: la anula el encargado o el admin'
        using errcode = 'PV325';
    end if;
  end if;
  update public.ventas set anulado = true, motivo_anulacion = el_motivo where id = v.id;
end
$$;

revoke all on function public.ventas_anular(uuid, text) from public, anon;
grant execute on function public.ventas_anular(uuid, text) to authenticated;

drop policy "ventas: el admin activo anula las de su local" on public.ventas;
revoke update (anulado, motivo_anulacion) on public.ventas from authenticated;

-- La nota de credito de una compra no paga esa misma compra (Santiago, 2026-12-19, pedido 233):
-- queda a favor para las otras de ese proveedor. Y sigue a su compra: se vuelve a calcular si se
-- edita ya pagada, se anula con ella y no se saca si ya pago otra cosa. No cambia datos cargados.

-- Cuanto del saldo a favor se puede usar en cada cosa por pagar, y cuanto no por ser la nota de esa
-- misma compra. Lo que falta de un pago en parte es de la compra de la primera de su cadena
-- (original_id). Lo ya usado en otras compras se toma primero de la nota de esta.
create or replace function public.saldos_para_pagar(el_por_pagar uuid default null)
returns table (por_pagar_id uuid, usable_centavos bigint, de_su_nota_centavos bigint)
language sql
stable
set search_path = ''
as $$
  with movimientos as (
    select g.proveedor_id, g.local_id,
           case when g.es_nota_de_credito then -g.monto_centavos else 0 end as nota,
           g.credito_usado_centavos as usado,
           coalesce(c.por_pagar_id, q.original_id, q.id) as origen
      from public.gastos g
      left join public.compras c on c.id = g.nota_de_la_compra
      left join public.gastos_por_pagar q on q.id = g.por_pagar_id
     where g.proveedor_id is not null and not g.anulado
       and (g.es_nota_de_credito or g.credito_usado_centavos > 0)
  ), saldos as (
    select p.id, sum(m.nota - m.usado) as saldo,
           coalesce(sum(m.nota) filter
             (where m.origen is distinct from coalesce(p.original_id, p.id)), 0)
           - coalesce(sum(m.usado) filter
               (where m.origen = coalesce(p.original_id, p.id)), 0) as de_las_otras
      from public.gastos_por_pagar p
      join movimientos m on m.proveedor_id = p.proveedor_id and m.local_id = p.local_id
     where not p.anulado and (el_por_pagar is null or p.id = el_por_pagar)
       and not exists (select 1 from public.gastos g where g.por_pagar_id = p.id and not g.anulado)
     group by p.id
  )
  select s.id, greatest(0, least(s.saldo, s.de_las_otras))::bigint,
         (s.saldo - greatest(0, least(s.saldo, s.de_las_otras)))::bigint
    from saldos s
   where s.saldo > 0
$$;

revoke all on function public.saldos_para_pagar(uuid) from public, anon;
grant execute on function public.saldos_para_pagar(uuid) to authenticated;

-- Lo usado al pagar sale del saldo de ese proveedor, sin la nota de la misma compra, y no pasa del
-- monto del pago.
create or replace function public.usar_saldo_a_favor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  saldo bigint;
begin
  -- Si ya esta pagado es un toque repetido: lo rechaza el indice unico, no la falta de saldo.
  if new.credito_usado_centavos = 0
     or exists (select 1 from public.gastos g
                 where g.por_pagar_id = new.por_pagar_id and not g.anulado) then
    return new;
  end if;
  if new.proveedor_id is null or new.es_nota_de_credito
     or new.credito_usado_centavos > new.monto_centavos then
    raise exception 'Ese saldo a favor no se puede usar aca' using errcode = 'PG220';
  end if;
  select coalesce(sum(case when g.es_nota_de_credito then -g.monto_centavos else 0 end)
                  - sum(g.credito_usado_centavos), 0)
    into saldo
    from public.gastos g
   where g.proveedor_id = new.proveedor_id and g.local_id = new.local_id and not g.anulado;
  if new.credito_usado_centavos > saldo then
    raise exception 'No alcanza el saldo a favor' using errcode = 'PG221';
  end if;
  if new.por_pagar_id is not null and new.credito_usado_centavos > coalesce(
       (select s.usable_centavos from public.saldos_para_pagar(new.por_pagar_id) s), 0) then
    raise exception 'La nota de credito de una compra no paga esa misma compra'
      using errcode = 'PG223';
  end if;
  return new;
end
$$;

-- Al pagar varias juntas, el saldo va a las que lo pueden usar. Si no entra entero no se paga nada.
create or replace function public.proveedores_pagar_deuda(datos jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  falta bigint := (datos ->> 'monto_centavos')::bigint;
  pedido bigint := coalesce((datos ->> 'credito_centavos')::bigint, 0);
  credito bigint := pedido;
  la_clave uuid := (datos ->> 'clave')::uuid;
  elegidas public.gastos_por_pagar[];
  p public.gastos_por_pagar;
  monto bigint;
  usado bigint;
  pagos integer := 0;
begin
  perform public.compras_exigir_admin();
  if exists (select 1 from public.gastos g where g.local_id = el_local and g.clave = la_clave) then
    return 0;
  end if;
  select array_agg(x order by x.vencimiento, x.id) into elegidas
    from public.gastos_por_pagar x
   where x.id in (select (jsonb_array_elements_text(datos -> 'ids'))::uuid)
     and x.local_id = el_local and not x.anulado
     and x.proveedor_id = (datos ->> 'proveedor_id')::uuid
     and not exists (select 1 from public.gastos g where g.por_pagar_id = x.id and not g.anulado);
  if coalesce(array_length(elegidas, 1), 0) <> jsonb_array_length(datos -> 'ids') then
    raise exception 'Algo de lo elegido ya no esta por pagar' using errcode = 'PG231';
  end if;
  if falta is null or falta <= 0 or credito < 0 or credito > falta then
    raise exception 'El monto no es valido' using errcode = 'PG233';
  end if;
  if falta > (select sum(e.monto_centavos) from unnest(elegidas) e) then
    raise exception 'Se paga de mas' using errcode = 'PG230',
      detail = (select sum(e.monto_centavos) from unnest(elegidas) e)::text;
  end if;
  if credito > coalesce((select s.saldo_centavos from public.saldos_a_favor() s
                          where s.proveedor_id = (datos ->> 'proveedor_id')::uuid), 0) then
    raise exception 'No alcanza el saldo a favor' using errcode = 'PG221';
  end if;
  perform set_config('manteca.pagando_deuda', 'si', true);
  foreach p in array elegidas loop
    exit when falta = 0;
    monto := least(falta, p.monto_centavos);
    usado := least(credito, monto, coalesce(
      (select s.usable_centavos from public.saldos_para_pagar(p.id) s), 0));
    perform public.proveedores_pagar_una(p, monto, usado, datos,
                                         case when pagos = 0 then la_clave else gen_random_uuid() end);
    falta := falta - monto;
    credito := credito - usado;
    pagos := pagos + 1;
  end loop;
  perform set_config('manteca.pagando_deuda', '', true);
  if credito > 0 then
    raise exception 'La nota de credito de una compra no paga esa misma compra'
      using errcode = 'PG223', detail = (pedido - credito)::text;
  end if;
  return pagos;
end
$$;

-- La nota de una version anterior se vuelve a calcular tambien si la compra se pago despues de
-- cargarla: ahi la une lo por pagar, no su gasto, y la nota vieja quedaba sumada a la nueva.
create or replace function public.compras_resolver_diferencia(g public.gastos, la_compra uuid,
                                                              el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  como text := nullif(diferencia ->> 'como', '');
  saldo bigint;
begin
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select c.id from public.compras c
                                  where c.gasto_id = g.id or c.por_pagar_id = g.por_pagar_id);
  -- Lo que quedo aparte y no se pago se vuelve a calcular.
  update public.gastos_por_pagar p set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where p.diferencia_de = g.id and not p.anulado
     and not exists (select 1 from public.gastos pa where pa.por_pagar_id = p.id and not pa.anulado);
  select g.monto_centavos + coalesce(sum(p.monto_centavos), 0) - el_valor into saldo
    from public.gastos_por_pagar p
   where p.diferencia_de = g.id and not p.anulado;
  if saldo = 0 then
    return;
  elsif saldo > 0 and como in ('a_favor', 'perdida') then
    update public.compras set diferencia = como where id = la_compra;
  elsif saldo > 0 and como = 'nota_de_credito' then
    update public.compras set diferencia = como where id = la_compra;
    perform public.notas_de_credito_anotar(g.local_id, g.proveedor_id,
      (now() at time zone 'America/Argentina/Buenos_Aires')::date, saldo, null, la_compra);
  elsif (saldo > 0 and como = 'devuelta') or (saldo < 0 and como = 'pagada') then
    perform public.compras_corregir_lo_pagado(g, g.monto_centavos - saldo);
  elsif saldo < 0 and como = 'por_pagar' then
    perform public.compras_dejar_por_pagar(g, la_compra, -saldo, diferencia ->> 'vencimiento');
  else
    raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
  end if;
end;
$$;

-- Anular la compra anula tambien su nota de credito, de cualquiera de sus versiones.
create or replace function public.compras_anular_lo_suyo(c public.compras, el_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente uuid;
begin
  update public.gastos n set anulado = true, motivo_anulacion = el_motivo
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select x.id from public.compras x
                                  where x.gasto_id = c.gasto_id or x.por_pagar_id = c.por_pagar_id);
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where id = c.gasto_id and not anulado
  returning por_pagar_id into pendiente;
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where por_pagar_id = c.por_pagar_id and not anulado;
  update public.gastos_por_pagar set anulado = true, motivo_anulacion = el_motivo
   where id in (c.por_pagar_id, pendiente) and not anulado;
end;
$$;

-- Una nota que ya pago otra cosa no se saca ni se achica. Se mira al terminar de guardar, porque al
-- corregir lo que vino la nota anterior se anula y se hace otra.
create or replace function public.controlar_nota_usada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select sum(case when g.es_nota_de_credito then -g.monto_centavos else 0 end)
             - sum(g.credito_usado_centavos)
        from public.gastos g
       where g.proveedor_id = new.proveedor_id and g.local_id = new.local_id
         and not g.anulado) < 0 then
    raise exception 'Esa nota de credito ya se uso en otro pago' using errcode = 'PG224';
  end if;
  return null;
end
$$;

revoke all on function public.controlar_nota_usada() from public, anon, authenticated;
drop trigger if exists controlar_nota_usada on public.gastos;
create constraint trigger controlar_nota_usada after update on public.gastos
  deferrable initially deferred
  for each row when (new.es_nota_de_credito and new.anulado and not old.anulado)
  execute function public.controlar_nota_usada();

-- 20261221120000_corregir_sin_cambiar_lo_demas
-- Vender y Ventas (Santiago, 2026-12-21, pedido 239): corregir una venta no cambia lo que no se toco.
-- Cada renglon que ya estaba viaja con su id y conserva su nombre, su precio y el que tenia el menu.
-- El precio a mano vale tambien en lo surtido, y el descuento acepta hasta dos decimales.

alter table public.ventas drop constraint if exists ventas_descuento_porcentaje_check;
alter table public.ventas alter column descuento_porcentaje type numeric(5, 2);
alter table public.ventas add constraint ventas_descuento_porcentaje_check
  check (descuento_porcentaje is null or (descuento_porcentaje > 0 and descuento_porcentaje <= 100));

-- Lo que la venta tiene guardado, como lo necesita quien la corrige: precio_centavos es el que vale
-- sin el cambio a mano. Va sin el costo, que la caja no ve. Lo pesado dice sus gramos en el nombre.
create or replace function public.ventas_para_editar(la_venta uuid)
returns table (
  renglon_id uuid, producto_id uuid, presentacion_id uuid, categoria_id uuid, descripcion text,
  cantidad numeric, gramos integer, precio_centavos bigint, especial_centavos bigint,
  menu_centavos bigint, subtotal_centavos bigint, surtida boolean, compartido boolean,
  unidades integer, gramos_de_la_forma integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select x.id, x.producto_id, x.presentacion_id, x.categoria_id, x.descripcion, x.cantidad, x.gramos,
         case when x.precio_cambiado
              then coalesce(x.precio_menu_centavos, x.de_hoy, x.precio_unitario_centavos)
              else x.precio_unitario_centavos end,
         case when x.precio_cambiado then x.precio_unitario_centavos end,
         x.precio_menu_centavos, x.subtotal_centavos, x.surtida, x.compartido, x.unidades,
         case when x.gramos is null then null
              when round(x.gramos::numeric / x.gramos_de_hoy, 3) = x.cantidad then x.gramos_de_hoy
              else round(x.gramos / x.cantidad)::integer end
    from (
      select r.*, pre.categoria_id, pre.unidades, pre.gramos gramos_de_hoy,
             case when pre.gramos is not null or r.cantidad <> trunc(r.cantidad)
                  then coalesce(substring(r.descripcion from '\((\d+) g\)$')::integer,
                                round(r.cantidad * pre.gramos)::integer) end gramos,
             coalesce(propio.monto_centavos, comun.monto_centavos) de_hoy,
             propio.monto_centavos is null compartido
        from public.ventas v
        join public.renglones_de_venta r on r.venta_id = v.id
        join public.presentaciones pre on pre.id = r.presentacion_id
        left join public.precios propio
          on propio.presentacion_id = pre.id and propio.producto_id = r.producto_id and propio.activo
        left join public.precios comun
          on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
       where v.id = la_venta and v.local_id = public.local_del_usuario()
         and public.trabaja_en_el_local()
    ) x
   order by x.fecha_creacion, x.id
$$;

revoke all on function public.ventas_para_editar(uuid) from public, anon, authenticated;
grant execute on function public.ventas_para_editar(uuid) to authenticated;

-- Las que siguen reciben la venta que se corrige; en una venta nueva va null.
drop function if exists public.ventas_validar_mostrador(uuid, jsonb);
drop function if exists public.ventas_cuenta_del_mostrador(uuid, jsonb);
drop function if exists public.ventas_renglones_del_mostrador(uuid, jsonb);
drop function if exists public.ventas_tipo_del_mostrador(uuid, jsonb);

-- Un tipo de venta desactivado sigue valiendo en la venta que ya lo tenia.
create or replace function public.ventas_tipo_del_mostrador(el_local uuid, datos jsonb,
                                                            la_venta uuid default null)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  el_tipo uuid;
begin
  if datos ->> 'canal_id' is null then
    select c.id into el_tipo from public.canales_de_venta c where c.local_id = el_local and c.de_sistema;
    return el_tipo;
  end if;
  select c.id into el_tipo from public.canales_de_venta c
   where c.id = (datos ->> 'canal_id')::uuid and c.local_id = el_local
     and (c.activo or c.id = (select v.canal_id from public.ventas v where v.id = la_venta));
  if el_tipo is null then
    raise exception 'Ese tipo de venta no esta disponible' using errcode = 'PV316';
  end if;
  return el_tipo;
end
$$;

-- Tres clases de renglon: un producto del menu, lo surtido y lo que la venta ya tenia, que sale de lo
-- guardado y no del menu. guardado_centavos viene solo si ese renglon quedo como estaba.
create or replace function public.ventas_renglones_del_mostrador(el_local uuid, datos jsonb,
                                                                 la_venta uuid default null)
returns table (
  orden bigint, producto_id uuid, presentacion_id uuid, categoria_id uuid, descripcion text,
  cantidad numeric, precio_centavos bigint, mandado_centavos bigint, unidades integer, gramos integer,
  compartido boolean, solo_centavos bigint, surtida boolean, precio_cambiado boolean,
  menu_centavos bigint, guardado_centavos bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with pedidos as (
    select r.orden, r.dato ? 'renglon_id' ya_estaba, (r.dato ->> 'renglon_id')::uuid renglon,
           coalesce((r.dato ->> 'surtida')::boolean, false) surtida,
           r.dato ->> 'producto_id' producto, (r.dato ->> 'presentacion_id')::uuid presentacion,
           (r.dato ->> 'cantidad')::numeric cantidad,
           coalesce((r.dato ->> 'gramos')::integer, 0) gramos,
           (r.dato ->> 'precio_centavos')::bigint mandado,
           (r.dato ->> 'precio_especial')::bigint especial
      from jsonb_array_elements(datos -> 'renglones') with ordinality as r (dato, orden)
  ), renglones as (
    select d.orden, p.id producto, pre.id presentacion, p.categoria_id categoria,
           p.nombre || ' · ' || pre.nombre nombre, d.cantidad, d.gramos, d.mandado, d.especial,
           coalesce(propio.monto_centavos, comun.monto_centavos) precio, pre.unidades,
           pre.gramos de_la_forma, propio.monto_centavos is null compartido, false surtida,
           null::bigint menu, null::bigint guardado
      from pedidos d
      join public.productos p on p.id = d.producto::uuid and p.local_id = el_local and p.activo
      join public.categorias c on c.id = p.categoria_id and c.activo
      join public.presentaciones pre
        on pre.id = d.presentacion and pre.categoria_id = p.categoria_id and pre.activo
      left join public.precios propio
        on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
      left join public.precios comun
        on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
     where not d.ya_estaba and not d.surtida
       and coalesce(propio.monto_centavos, comun.monto_centavos) is not null
       and not public.forma_apagada(p.id, pre.id)
    union all
    select d.orden, null, pre.id, c.id, c.nombre || ' surtidas · ' || pre.nombre, d.cantidad, 0,
           d.mandado, d.especial, comun.monto_centavos, pre.unidades, null, true, true, null, null
      from pedidos d
      join public.presentaciones pre
        on pre.id = d.presentacion and pre.activo and pre.unidades is not null and pre.gramos is null
      join public.categorias c on c.id = pre.categoria_id and c.activo and c.local_id = el_local
      join public.precios comun
        on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
     where not d.ya_estaba and d.surtida
    union all
    select d.orden, g.producto_id, g.presentacion_id, g.categoria_id,
           case when g.gramos is null then g.descripcion
                else regexp_replace(g.descripcion, ' \(\d+ g\)$', '') end,
           d.cantidad, d.gramos, d.mandado, d.especial, g.precio_centavos, g.unidades,
           g.gramos_de_la_forma, g.compartido, g.surtida, g.menu_centavos,
           case when d.especial is not distinct from g.especial_centavos
                 and case when g.gramos is null then d.cantidad = g.cantidad
                          else d.gramos = g.gramos end
                then g.subtotal_centavos end
      from pedidos d
      join public.ventas_para_editar(la_venta) g on g.renglon_id = d.renglon
  )
  select x.orden, x.producto, x.presentacion, x.categoria,
         x.nombre || case when x.de_la_forma is null then '' else ' (' || x.gramos || ' g)' end,
         case when x.de_la_forma is null then x.cantidad else x.gramos::numeric / x.de_la_forma end,
         coalesce(x.especial, x.precio), coalesce(x.especial, x.mandado), x.unidades,
         case when x.de_la_forma is null then null else x.gramos end,
         x.compartido and x.especial is null,
         case when x.de_la_forma is null then (x.cantidad * coalesce(x.especial, x.precio))::bigint
              else round(coalesce(x.especial, x.precio) * x.gramos::numeric / x.de_la_forma)::bigint end,
         x.surtida, x.especial is not null, x.menu, x.guardado
    from renglones x
$$;

-- La cuenta: lo que sale menos entre cada forma por su lado y todo junto por cantidad (docena, media
-- docena). Una categoria que quedo como estaba conserva lo que se cobro por ella.
create or replace function public.ventas_cuenta_del_mostrador(el_local uuid, datos jsonb,
                                                              la_venta uuid default null)
returns table (
  orden bigint, producto_id uuid, presentacion_id uuid, descripcion text, cantidad numeric,
  precio_centavos bigint, subtotal_centavos bigint, surtida boolean, precio_cambiado boolean,
  menu_centavos bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with renglones as materialized (
    select x.*, x.compartido and x.unidades is not null and x.gramos is null as junta
      from public.ventas_renglones_del_mostrador(el_local, datos, la_venta) x
  ), intactas as (
    select x.categoria_id from renglones x
     group by x.categoria_id
    having bool_and(x.guardado_centavos is not null)
       and count(*) = (select count(*) from public.renglones_de_venta r
                         join public.presentaciones pre on pre.id = r.presentacion_id
                        where r.venta_id = la_venta and pre.categoria_id = x.categoria_id)
  ), por_cantidad as (
    select x.categoria_id, max(x.orden) ultimo, sum(x.solo_centavos)::bigint antes,
           public.ventas_precio_en_paquetes(x.categoria_id, sum(x.cantidad * x.unidades)::bigint) ahora
      from renglones x
     where x.junta and not exists (select 1 from intactas i where i.categoria_id = x.categoria_id)
     group by x.categoria_id
  ), partes as (
    select x.orden, x.categoria_id, p.ahora, x.orden = p.ultimo as es_el_ultimo,
           (p.ahora * x.solo_centavos) / p.antes parte
      from renglones x
      join por_cantidad p on p.categoria_id = x.categoria_id and p.ahora < p.antes
     where x.junta
  ), repartidas as (
    select p.orden, p.parte + case when p.es_el_ultimo
             then p.ahora - sum(p.parte) over (partition by p.categoria_id) else 0 end subtotal
      from partes p
  )
  select x.orden, x.producto_id, x.presentacion_id, x.descripcion, x.cantidad, x.precio_centavos,
         (case when i.categoria_id is not null then x.guardado_centavos
               else coalesce(r.subtotal, x.solo_centavos) end)::bigint,
         x.surtida, x.precio_cambiado, x.menu_centavos
    from renglones x
    left join intactas i on i.categoria_id = x.categoria_id
    left join repartidas r on r.orden = x.orden
   order by x.orden
$$;

create or replace function public.ventas_validar_mostrador(el_local uuid, datos jsonb,
                                                           la_venta uuid default null)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  renglones jsonb := coalesce(datos -> 'renglones', '[]');
  cambiado text;
  lo_que_suma bigint;
  el_total bigint;
begin
  if jsonb_array_length(renglones) = 0 then
    raise exception 'La venta no tiene productos' using errcode = 'PV302';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) r
              where case when r ? 'gramos'
                         then (r ->> 'gramos')::numeric < 1 or (r ->> 'gramos')::numeric > 99999
                              or (r ->> 'gramos')::numeric <> trunc((r ->> 'gramos')::numeric)
                         else (r ->> 'cantidad')::numeric < 1
                              or (r ->> 'cantidad')::numeric <> trunc((r ->> 'cantidad')::numeric) end) then
    raise exception 'La cantidad es un entero desde 1' using errcode = 'PV313';
  end if;
  perform public.ventas_validar_precios_a_mano(datos);
  -- Cada edicion guarda los renglones de nuevo: un id que ya no esta es de una version anterior.
  if la_venta is not null
     and exists (select 1 from jsonb_array_elements(renglones) r
                  where r ? 'renglon_id'
                    and not exists (select 1 from public.renglones_de_venta g
                                     where g.venta_id = la_venta
                                       and g.id = (r ->> 'renglon_id')::uuid)) then
    raise exception 'La venta cambio mientras la editabas' using errcode = 'PV326';
  end if;
  if (select count(*) from public.ventas_renglones_del_mostrador(el_local, datos, la_venta))
     <> jsonb_array_length(renglones)
     or exists (select 1 from public.ventas_renglones_del_mostrador(el_local, datos, la_venta) x
                 where (x.gramos is null) = ((renglones -> (x.orden::int - 1)) ? 'gramos')) then
    raise exception 'Ese producto no esta disponible' using errcode = 'PV304';
  end if;
  select x.descripcion into cambiado
    from public.ventas_renglones_del_mostrador(el_local, datos, la_venta) x
   where x.precio_centavos <> x.mandado_centavos limit 1;
  if cambiado is not null then
    raise exception 'Cambio el precio de %', cambiado using errcode = 'PV310';
  end if;
  select sum(x.subtotal_centavos)::bigint into lo_que_suma
    from public.ventas_cuenta_del_mostrador(el_local, datos, la_venta) x;
  el_total := lo_que_suma - public.ventas_descuento_del_mostrador(lo_que_suma, datos);
  if el_total = 0 then
    raise exception 'El descuento no es valido' using errcode = 'PV320';
  end if;
  perform public.ventas_validar_pagos_del_mostrador(datos, el_total);
  return el_total;
end
$$;

revoke all on function public.ventas_tipo_del_mostrador(uuid, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.ventas_renglones_del_mostrador(uuid, jsonb, uuid)
  from public, anon, authenticated;
revoke all on function public.ventas_cuenta_del_mostrador(uuid, jsonb, uuid)
  from public, anon, authenticated;
revoke all on function public.ventas_validar_mostrador(uuid, jsonb, uuid) from public, anon, authenticated;

-- El precio que tenia el menu se conserva en lo que ya estaba; en lo nuevo lo pone el disparador.
create or replace function public.ventas_poner_renglones(la_venta uuid, el_local uuid, datos jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos, surtida,
                                         precio_cambiado, precio_menu_centavos)
  select el_local, la_venta, x.producto_id, x.presentacion_id, x.descripcion, x.cantidad,
         x.precio_centavos, x.subtotal_centavos, x.surtida, x.precio_cambiado, x.menu_centavos
    from public.ventas_cuenta_del_mostrador(el_local, datos, la_venta) x
   order by x.orden
$$;

-- Tambien lo surtido guarda el precio que tenia el menu: es el comun de su forma.
create or replace function public.ventas_anotar_precio_del_menu()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.precio_menu_centavos is null and new.presentacion_id is not null
     and (new.producto_id is not null or new.surtida) then
    select coalesce(propio.monto_centavos, comun.monto_centavos)
      into new.precio_menu_centavos
      from public.presentaciones pre
      left join public.precios propio
        on propio.presentacion_id = pre.id and propio.producto_id = new.producto_id and propio.activo
      left join public.precios comun
        on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
     where pre.id = new.presentacion_id;
  end if;
  return new;
end
$$;

-- El costo que la venta ya tenia, tambien el de lo surtido, que no lleva producto.
create or replace function public.ventas_costos_anteriores(la_venta uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('venta', la_venta, 'costos', coalesce(jsonb_object_agg(
           coalesce(r.producto_id::text, 'surtida') || '|' || r.presentacion_id::text,
           r.costo_unitario_centavos), '{}'))
    from public.renglones_de_venta r
   where r.venta_id = la_venta and (r.producto_id is not null or r.surtida)
     and r.costo_unitario_centavos is not null;
$$;

create or replace function public.renglones_de_venta_costo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  anteriores jsonb := nullif(current_setting('manteca.costos_de_la_venta', true), '')::jsonb;
begin
  if new.costo_unitario_centavos is null and anteriores ->> 'venta' = new.venta_id::text then
    new.costo_unitario_centavos :=
      (anteriores -> 'costos' ->> (coalesce(new.producto_id::text, 'surtida') || '|'
                                   || new.presentacion_id::text))::bigint;
  end if;
  if new.costo_unitario_centavos is null and new.producto_id is not null
     and new.presentacion_id is not null then
    select c.costo_centavos into new.costo_unitario_centavos
      from public.costos_de_productos_del_local(new.local_id) c
     where c.producto_id = new.producto_id and c.presentacion_id = new.presentacion_id
       and c.estado = 'ok';
  end if;
  if new.costo_unitario_centavos is null and new.producto_id is null and new.surtida
     and new.presentacion_id is not null then
    select round(avg(c.costo_centavos))::bigint into new.costo_unitario_centavos
      from public.costos_de_productos_del_local(new.local_id) c
     where c.presentacion_id = new.presentacion_id and c.estado = 'ok';
  end if;
  return new;
end;
$$;

-- El porcentaje y los montos en pesos aceptan hasta dos decimales.
create or replace function public.ventas_descuento_del_mostrador(lo_que_suma bigint, datos jsonb)
returns bigint
language plpgsql
immutable
set search_path = ''
as $$
declare
  d jsonb := datos -> 'descuento';
  valor numeric;
begin
  if d is null or jsonb_typeof(d) = 'null' then
    return 0;
  end if;
  valor := (d ->> 'valor')::numeric;
  if coalesce(d ->> 'tipo', '') not in ('porcentaje', 'monto', 'total') or valor is null or valor <= 0
     or valor <> round(valor, 2) or (d ->> 'tipo' = 'porcentaje' and valor > 100)
     or char_length(trim(coalesce(d ->> 'motivo', ''))) not between 3 and 300 then
    raise exception 'El descuento no es valido' using errcode = 'PV320';
  end if;
  return case d ->> 'tipo'
    when 'porcentaje' then round(lo_que_suma * valor / 100)::bigint
    when 'monto' then least(lo_que_suma, (valor * 100)::bigint)
    else greatest(0, lo_que_suma - (valor * 100)::bigint) end;
end
$$;

create or replace function public.ventas_anotar_descuento(la_venta uuid, el_local uuid, datos jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  lo_que_suma bigint;
begin
  select sum(r.subtotal_centavos)::bigint into lo_que_suma
    from public.renglones_de_venta r where r.venta_id = la_venta;
  update public.ventas
     set descuento_centavos = public.ventas_descuento_del_mostrador(lo_que_suma, datos),
         motivo_descuento = nullif(trim(coalesce(datos -> 'descuento' ->> 'motivo', '')), ''),
         descuento_tipo = datos -> 'descuento' ->> 'tipo',
         descuento_porcentaje = case when datos -> 'descuento' ->> 'tipo' = 'porcentaje'
                                     then (datos -> 'descuento' ->> 'valor')::numeric end,
         motivo_precio = case when exists (select 1 from public.renglones_de_venta r
                                            where r.venta_id = la_venta and r.precio_cambiado)
                              then nullif(trim(coalesce(datos ->> 'motivo_precio', '')), '') end
   where id = la_venta and local_id = el_local;
end
$$;

-- Los renglones de antes se sacan despues de poner los nuevos, que salen de ellos.
create or replace function public.ventas_editar(la_venta uuid, datos jsonb, el_motivo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  v public.ventas;
  antes jsonb;
  el_tipo uuid;
  el_total bigint;
  los_de_antes uuid[];
begin
  if not (public.es_caja_activa() or public.es_encargado_o_admin()) then
    raise exception 'No tenes permiso para editar ventas' using errcode = '42501';
  end if;
  select * into v from public.ventas x where x.id = la_venta and x.local_id = el_local for update;
  perform public.ventas_controlar_edicion(v, el_motivo);
  antes := public.ventas_como_esta(la_venta);
  el_tipo := public.ventas_tipo_del_mostrador(el_local, datos, la_venta);
  el_total := public.ventas_validar_mostrador(el_local, datos, la_venta);
  los_de_antes := array(select r.id from public.renglones_de_venta r where r.venta_id = la_venta);
  perform set_config('manteca.costos_de_la_venta',
                     public.ventas_costos_anteriores(la_venta)::text, true);
  perform public.ventas_poner_renglones(la_venta, el_local, datos);
  perform set_config('manteca.costos_de_la_venta', '', true);
  delete from public.renglones_de_venta where id = any (los_de_antes);
  delete from public.pagos_de_venta where venta_id = la_venta;
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  select el_local, la_venta, (p ->> 'medio')::public.medio_de_caja, (p ->> 'monto_centavos')::bigint
    from jsonb_array_elements(datos -> 'pagos') p;
  update public.ventas
     set total_centavos = el_total, canal_id = el_tipo, editada = true,
         motivo_edicion = trim(el_motivo), editada_por = auth.uid(), fecha_edicion = now()
   where id = la_venta;
  perform public.ventas_anotar_descuento(la_venta, el_local, datos);
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues, motivo)
  values (el_local, auth.uid(), 'ventas', la_venta::text, 'cambio', antes,
          public.ventas_como_esta(la_venta), trim(el_motivo));
  return jsonb_build_object('id', la_venta, 'total_centavos', el_total);
end
$$;

-- 20261221130000_descartar_venta_sin_mandar
-- Una venta cobrada sin conexion que la base rechazo se puede descartar (pedido 239): no llega a
-- ventas, pero deja registro en Auditoria con quien, que llevaba, cuanto era y por que.
create or replace function public.ventas_descartar_sin_mandar(datos jsonb, el_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  motivo_limpio text := trim(coalesce(el_motivo, ''));
begin
  if not public.trabaja_en_el_local() then
    raise exception 'No tenes permiso para descartar ventas' using errcode = '42501';
  end if;
  if char_length(motivo_limpio) not between 3 and 300 then
    raise exception 'Falta el motivo' using errcode = 'PV319';
  end if;
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, despues, motivo)
  values (
    public.local_del_usuario(),
    (select auth.uid()),
    'ventas_sin_mandar',
    (datos ->> 'clave')::uuid::text,
    'anulacion',
    jsonb_strip_nulls(jsonb_build_object(
      'total_centavos', (datos ->> 'total_centavos')::bigint,
      'descripcion', left(datos ->> 'detalle', 500),
      'cobrada_en', (datos ->> 'cobrada_en')::timestamptz,
      'cobrada_por', left(datos ->> 'cobrada_por', 200)
    )),
    motivo_limpio
  );
end
$$;

revoke all on function public.ventas_descartar_sin_mandar(jsonb, text) from public, anon;
grant execute on function public.ventas_descartar_sin_mandar(jsonb, text) to authenticated;

-- 20261221140000_lo_anotado_pasa_de_turno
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

-- 20261221150000_corregir_compras_y_pagos
-- Corregir una compra o anular un pago no cambia lo que se debe (revision general, pedido 241): lo
-- que quedo de un pago se sigue hasta el final, la nota conserva su fecha y la factura llega a
-- Gastos. El proveedor de una compra no se cambia desde el gasto y Nueva compra usa saldo a favor.
create or replace function public.compras_lo_que_quedo(el_pago uuid)
returns table (por_pagar_id uuid, de_pago uuid, monto_centavos bigint, fecha_creacion timestamptz,
               nivel integer, pago_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive cadena as (
    select p.id, p.diferencia_de, p.monto_centavos, p.fecha_creacion, 1 as nivel
      from public.gastos_por_pagar p
     where p.diferencia_de = el_pago and not p.anulado
    union all
    select p.id, p.diferencia_de, p.monto_centavos, p.fecha_creacion, c.nivel + 1
      from cadena c
      join public.gastos g on g.por_pagar_id = c.id and not g.anulado
      join public.gastos_por_pagar p on p.diferencia_de = g.id and not p.anulado
  )
  select c.id, c.diferencia_de, c.monto_centavos, c.fecha_creacion, c.nivel, g.id
    from cadena c
    left join public.gastos g on g.por_pagar_id = c.id and not g.anulado
$$;

-- La nota de credito vigente de una compra, tambien si se cargo en una version anterior.
create or replace function public.compras_nota_vigente(el_gasto uuid, el_por_pagar uuid)
returns public.gastos
language sql
stable
security definer
set search_path = ''
as $$
  select n.* from public.gastos n
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select c.id from public.compras c
                                  where c.gasto_id = el_gasto or c.por_pagar_id = el_por_pagar)
   order by n.fecha_creacion
   limit 1
$$;

-- Lo por pagar que se pago en parte vuelve a decir lo pagado mas lo que quedo: si se anula el
-- pago, se debe el total corregido.
create or replace function public.compras_cuadrar_lo_por_pagar(g public.gastos)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  fila record;
begin
  for fila in
    select q.por_pagar_id, q.pago_id, q.nivel from public.compras_lo_que_quedo(g.id) q
     where q.pago_id is not null
    union all
    select g.por_pagar_id, g.id, 0 where g.por_pagar_id is not null
    order by nivel desc
  loop
    update public.gastos_por_pagar p
       set monto_centavos = pa.monto_centavos
           + coalesce((select sum(r.monto_centavos) from public.gastos_por_pagar r
                        where r.queda_de_pago = pa.id and not r.anulado), 0)
      from public.gastos pa
     where p.id = fila.por_pagar_id and pa.id = fila.pago_id
       and exists (select 1 from public.gastos_por_pagar r
                    where r.queda_de_pago = pa.id
                      and (not r.anulado or r.motivo_anulacion = 'Se corrigió lo que vino'));
  end loop;
end;
$$;

-- Con el mismo total y sin otra respuesta, corregir no cambia lo pagado ni la nota (pedido 241).
create or replace function public.compras_ajustar_lo_pagado(
  c public.compras, la_nueva uuid, el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.gastos;
  como text := coalesce(diferencia ->> 'como', '');
  cuadra bigint;
begin
  if c.por_pagar_id is not null then
    update public.gastos_por_pagar set compra_id = la_nueva where id = c.por_pagar_id
    returning monto_centavos into cuadra;
    select * into g from public.gastos where por_pagar_id = c.por_pagar_id and not anulado;
  else
    update public.gastos set compra_id = la_nueva where id = c.gasto_id and not anulado
    returning * into g;
    if not found then
      raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
    end if;
  end if;
  if g.id is not null then
    select g.monto_centavos
           + coalesce(sum(q.monto_centavos) filter (where q.de_pago = g.id), 0) into cuadra
      from public.compras_lo_que_quedo(g.id) q;
  end if;
  if el_valor = c.total_centavos and como in ('', coalesce(c.diferencia, ''))
     and (c.diferencia is not null or cuadra = el_valor) then
    update public.compras set diferencia = c.diferencia where id = la_nueva;
    update public.gastos set nota_de_la_compra = la_nueva
     where id = (public.compras_nota_vigente(c.gasto_id, c.por_pagar_id)).id;
  elsif g.id is null then
    perform public.compras_ajustar_por_pagar(c, la_nueva, el_valor, diferencia);
  else
    perform public.compras_resolver_diferencia(g, la_nueva, el_valor, diferencia);
  end if;
end;
$$;

create or replace function public.compras_ajustar_por_pagar(
  c public.compras, la_nueva uuid, el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.gastos_por_pagar;
  nota public.gastos := public.compras_nota_vigente(null, c.por_pagar_id);
  saldo bigint;
  como text := coalesce(diferencia ->> 'como', '');
begin
  select * into p from public.gastos_por_pagar where id = c.por_pagar_id;
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select x.id from public.compras x where x.por_pagar_id = p.id);
  saldo := p.monto_centavos - el_valor;
  if saldo < 0 or (saldo > 0 and como = 'pago_menos') then
    update public.gastos_por_pagar set monto_centavos = el_valor where id = p.id;
  elsif saldo > 0 then
    if como <> 'nota_de_credito' then
      raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
    end if;
    update public.compras set diferencia = 'nota_de_credito' where id = la_nueva;
    perform public.notas_de_credito_anotar(p.local_id, p.proveedor_id,
      coalesce(nota.fecha, (now() at time zone 'America/Argentina/Buenos_Aires')::date), saldo,
      nota.comprobante, la_nueva);
  end if;
end;
$$;

-- Lo pagado cuenta todos los pagos de la compra, tambien los de lo que quedo. Si falta y habia algo
-- pendiente, lo pendiente sigue al total nuevo sin preguntar.
create or replace function public.compras_resolver_diferencia(
  g public.gastos, la_compra uuid, el_valor bigint, diferencia jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  como text := coalesce(diferencia ->> 'como', '');
  nota public.gastos := public.compras_nota_vigente(g.id, g.por_pagar_id);
  saldo bigint;
  pendiente uuid;
begin
  update public.gastos n set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select c.id from public.compras c
                                  where c.gasto_id = g.id or c.por_pagar_id = g.por_pagar_id);
  select g.monto_centavos + coalesce(sum(q.monto_centavos) filter (where q.pago_id is not null), 0)
         - coalesce(sum(q.monto_centavos) filter (where q.de_pago <> g.id), 0) - el_valor
    into saldo
    from public.compras_lo_que_quedo(g.id) q;
  if saldo < 0 and como not in ('por_pagar', 'pagada') then
    select q.por_pagar_id into pendiente from public.compras_lo_que_quedo(g.id) q
     where q.pago_id is null order by q.fecha_creacion, q.por_pagar_id limit 1;
  end if;
  update public.gastos_por_pagar p set anulado = true, motivo_anulacion = 'Se corrigió lo que vino'
   where p.id in (select q.por_pagar_id from public.compras_lo_que_quedo(g.id) q
                   where q.pago_id is null)
     and p.id is distinct from pendiente;
  if pendiente is not null then
    update public.gastos_por_pagar set monto_centavos = -saldo where id = pendiente;
  elsif saldo > 0 and como in ('a_favor', 'perdida') then
    update public.compras set diferencia = como where id = la_compra;
  elsif saldo > 0 and como = 'nota_de_credito' then
    update public.compras set diferencia = como where id = la_compra;
    perform public.notas_de_credito_anotar(g.local_id, g.proveedor_id,
      coalesce(nota.fecha, (now() at time zone 'America/Argentina/Buenos_Aires')::date), saldo,
      nota.comprobante, la_compra);
  elsif (saldo > 0 and como = 'devuelta') or (saldo < 0 and como = 'pagada') then
    perform public.compras_corregir_lo_pagado(g, g.monto_centavos - saldo);
  elsif saldo < 0 and como = 'por_pagar' then
    perform public.compras_dejar_por_pagar(g, la_compra, -saldo, diferencia ->> 'vencimiento');
  elsif saldo <> 0 then
    raise exception 'Elegi que paso con la diferencia' using errcode = 'PU313';
  end if;
  perform public.compras_cuadrar_lo_por_pagar(g);
end;
$$;

-- La factura que llega despues se anota tambien en el pago y en lo por pagar, si no tenian otra.
create or replace function public.compras_pasar_la_factura(c public.compras, la_factura text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  antes text := 'Compra' || coalesce(' ' || c.factura, '');
  ahora text := 'Compra' || coalesce(' ' || la_factura, '');
  pago uuid := coalesce(c.gasto_id, (select g.id from public.gastos g
                                      where g.por_pagar_id = c.por_pagar_id and not g.anulado));
  pagos uuid[];
  deudas uuid[];
begin
  if la_factura is not distinct from c.factura then
    return;
  end if;
  select array_agg(q.pago_id) || pago, array_agg(q.por_pagar_id) || c.por_pagar_id
    into pagos, deudas from public.compras_lo_que_quedo(pago) q;
  update public.gastos g
     set comprobante = la_factura,
         descripcion = case when g.descripcion = antes then ahora else g.descripcion end
   where g.id = any (pagos) and not g.anulado
     and (g.comprobante is null or g.comprobante is not distinct from c.factura);
  update public.gastos_por_pagar p
     set comprobante = la_factura,
         descripcion = case when p.descripcion = antes then ahora else p.descripcion end
   where p.id = any (deudas) and not p.anulado
     and (p.comprobante is null or p.comprobante is not distinct from c.factura);
end;
$$;

-- Anular la compra anula todos sus pagos y lo que quedaba, de lo ultimo a lo primero.
create or replace function public.compras_anular_lo_suyo(c public.compras, el_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  fila record;
  pendiente uuid;
  pago uuid := coalesce(c.gasto_id, (select g.id from public.gastos g
                                      where g.por_pagar_id = c.por_pagar_id and not g.anulado));
begin
  update public.gastos n set anulado = true, motivo_anulacion = el_motivo
   where n.es_nota_de_credito and not n.anulado
     and n.nota_de_la_compra in (select x.id from public.compras x
                                  where x.gasto_id = c.gasto_id or x.por_pagar_id = c.por_pagar_id);
  for fila in select * from public.compras_lo_que_quedo(pago) q order by q.nivel desc loop
    update public.gastos set anulado = true, motivo_anulacion = el_motivo
     where id = fila.pago_id and not anulado;
    update public.gastos_por_pagar set anulado = true, motivo_anulacion = el_motivo
     where id = fila.por_pagar_id and not anulado;
  end loop;
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where id = c.gasto_id and not anulado
  returning por_pagar_id into pendiente;
  update public.gastos set anulado = true, motivo_anulacion = el_motivo
   where por_pagar_id = c.por_pagar_id and not anulado;
  update public.gastos_por_pagar set anulado = true, motivo_anulacion = el_motivo
   where id in (c.por_pagar_id, pendiente) and not anulado;
end;
$$;

-- Anulada sola la nota, la compra queda sin resolver: ya no dice que la tiene.
create or replace function public.anular_compra_del_gasto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.anulado or old.anulado
     or coalesce(current_setting('manteca.desde_compras', true), '') = 'si' then
    return new;
  end if;
  if old.compra_id is not null then
    update public.compras
       set anulado = true, motivo_anulacion = left('Se anulo su gasto: ' || new.motivo_anulacion, 300),
           anulado_por = (select auth.uid()), fecha_anulacion = now()
     where id = old.compra_id and not anulado;
  end if;
  update public.compras set diferencia = null
   where id = old.nota_de_la_compra and not anulado and diferencia = 'nota_de_credito';
  return new;
end;
$$;

-- Vuelve a por pagar solo lo que alguien quito con "No se paga". Lo que se anulo solo, con su pago
-- o su compra, no: la deuda entera ya volvio, y se deberia dos veces.
create or replace function public.vuelve_a_por_pagar(p public.gastos_por_pagar)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p.anulado and p.compra_id is null
     and coalesce(p.motivo_anulacion, '') not in ('Se anuló el pago', 'Se corrigió lo que vino')
     and coalesce(p.motivo_anulacion, '') not like 'Se anulo la compra: %'
     and not exists (select 1 from public.gastos g
                      where g.id in (p.queda_de_pago, p.diferencia_de) and g.anulado)
$$;

revoke all on function public.compras_lo_que_quedo(uuid) from public, anon, authenticated;
revoke all on function public.compras_nota_vigente(uuid, uuid) from public, anon, authenticated;
revoke all on function public.compras_cuadrar_lo_por_pagar(public.gastos)
  from public, anon, authenticated;
revoke all on function public.compras_pasar_la_factura(public.compras, text)
  from public, anon, authenticated;
revoke all on function public.vuelve_a_por_pagar(public.gastos_por_pagar) from public, anon;
grant execute on function public.vuelve_a_por_pagar(public.gastos_por_pagar) to authenticated;

create or replace function public.compras_editar(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  otros bigint := coalesce((datos ->> 'otros_cargos_centavos')::bigint, 0);
  c public.compras;
  la_nueva uuid;
  el_valor bigint;
  la_factura text;
begin
  perform public.compras_exigir_admin();
  la_nueva := public.compras_ya_cargada(el_local, datos);
  if la_nueva is not null then
    return la_nueva;
  end if;
  select * into c from public.compras
   where id = (datos ->> 'compra_id')::uuid and local_id = el_local
     and estado = 'recibida' and not anulado;
  if not found then
    raise exception 'Esa compra ya no esta disponible' using errcode = 'PU308';
  end if;
  perform public.compras_controlar_edicion(c, datos -> 'renglones');
  -- La factura llega con la mercaderia: si viene, se anota; si no, queda la que tenia.
  la_factura := case when datos ? 'factura' then nullif(trim(datos ->> 'factura'), '')
                     else c.factura end;
  update public.compras set anulado = true, motivo_anulacion = 'Se corrigió lo que vino',
         anulado_por = (select auth.uid()), fecha_anulacion = now()
   where id = c.id;
  -- Con la fecha de carga de la vieja: el costo de cada insumo sigue saliendo del mismo orden.
  insert into public.compras (local_id, proveedor_id, estado, fecha, otros_cargos_centavos, factura,
                              gasto_id, por_pagar_id, clave, fecha_creacion)
  values (el_local, c.proveedor_id, 'recibida', c.fecha, otros, la_factura, c.gasto_id,
          c.por_pagar_id, nullif(datos ->> 'clave', '')::uuid, c.fecha_creacion)
  returning id into la_nueva;
  perform public.compras_copiar_renglones(c.id, la_nueva, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) + otros into el_valor
    from public.renglones_de_compra r where r.compra_id = la_nueva;
  if el_valor <= 0 then
    raise exception 'La compra no puede ser de cero' using errcode = 'PU305';
  end if;
  update public.compras set total_centavos = el_valor where id = la_nueva;
  perform set_config('manteca.desde_compras', 'si', true);
  perform public.compras_ajustar_lo_pagado(c, la_nueva, el_valor,
                                           coalesce(datos -> 'diferencia', '{}'::jsonb));
  perform public.compras_pasar_la_factura(c, la_factura);
  perform set_config('manteca.desde_compras', '', true);
  return la_nueva;
end;
$$;

create or replace function public.gastos_volver_a_por_pagar(el_por_pagar uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  fila public.gastos_por_pagar;
begin
  if not public.es_encargado_o_admin() then
    raise exception 'No tenes permiso para cambiar los gastos' using errcode = '42501';
  end if;
  select * into fila from public.gastos_por_pagar p
   where p.id = el_por_pagar and p.local_id = public.local_del_usuario();
  if not found or not fila.anulado then
    raise exception 'Eso no esta quitado' using errcode = 'PG214';
  end if;
  if fila.compra_id is not null then
    raise exception 'Lo de una compra se vuelve a cargar con lo que vino' using errcode = 'PG215';
  end if;
  if not public.vuelve_a_por_pagar(fila) then
    raise exception 'Se quito al anular su pago o su compra' using errcode = 'PG214';
  end if;
  perform set_config('manteca.volviendo_a_por_pagar', 'si', true);
  update public.gastos_por_pagar
     set anulado = false, motivo_anulacion = null, anulado_por = null, fecha_anulacion = null
   where id = el_por_pagar;
  perform set_config('manteca.volviendo_a_por_pagar', '', true);
end
$$;

create or replace function public.compras_generar_pago(la_compra uuid, pago jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compras;
  mercaderia uuid;
  descripcion text;
  nuevo uuid;
begin
  select * into c from public.compras where id = la_compra;
  mercaderia := public.compras_mercaderia(c.local_id);
  descripcion := 'Compra' || coalesce(' ' || c.factura, '');
  if pago ->> 'tipo' = 'por_pagar' then
    insert into public.gastos_por_pagar (local_id, vencimiento, categoria_id, monto_centavos,
                                         descripcion, proveedor_id, comprobante, compra_id)
    values (c.local_id, (pago ->> 'vencimiento')::date, mercaderia, c.total_centavos, descripcion,
            c.proveedor_id, c.factura, c.id)
    returning id into nuevo;
    update public.compras set por_pagar_id = nuevo where id = c.id;
  elsif pago ->> 'tipo' = 'pagada' then
    insert into public.gastos (local_id, fecha, categoria_id, monto_centavos, descripcion,
                               proveedor_id, medio_de_pago, comprobante, compra_id,
                               credito_usado_centavos)
    values (c.local_id, (pago ->> 'fecha')::date, mercaderia, c.total_centavos, descripcion,
            c.proveedor_id, (pago ->> 'medio')::public.medio_de_pago, c.factura, c.id,
            coalesce((pago ->> 'credito_centavos')::bigint, 0))
    returning id into nuevo;
    update public.compras set gasto_id = nuevo where id = c.id;
  else
    raise exception 'Elegi si se pago o queda por pagar' using errcode = 'PU311';
  end if;
end;
$$;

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
  -- El pago de lo por pagar de una compra tampoco cambia de monto: sale de lo que vino.
  if tg_op = 'UPDATE' and old.por_pagar_id is not null
     and new.monto_centavos <> old.monto_centavos
     and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si'
     and exists (select 1 from public.gastos_por_pagar p
                  where p.id = old.por_pagar_id and p.compra_id is not null) then
    raise exception 'Es el gasto de una compra: se anula la compra' using errcode = 'PG212';
  end if;
  -- El saldo a favor y la compra son de ese proveedor: cambiarlo los pasaria a otro.
  if tg_op = 'UPDATE' and new.proveedor_id is distinct from old.proveedor_id
     and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si' then
    if old.compra_id is not null
       or exists (select 1 from public.gastos_por_pagar p
                   where p.id = old.por_pagar_id
                     and (p.compra_id is not null or p.diferencia_de is not null)) then
      raise exception 'El proveedor es el de la compra' using errcode = 'PG218';
    end if;
    if old.credito_usado_centavos > 0 then
      raise exception 'Se pago con saldo a favor de ese proveedor' using errcode = 'PG219';
    end if;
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

create or replace function public.reglas_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fijo public.gastos_recurrentes;
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if tg_op = 'UPDATE' then
    if old.anulado then
      -- Lo quitado vuelve a por pagar solo con gastos_volver_a_por_pagar (pedido 172).
      if coalesce(current_setting('manteca.volviendo_a_por_pagar', true), '') = 'si'
         and not new.anulado then
        return new;
      end if;
      raise exception 'Lo anulado no se cambia' using errcode = 'PG204';
    end if;
    if old.compra_id is not null
       and (new.anulado or new.monto_centavos <> old.monto_centavos)
       and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si' then
      raise exception 'Es lo por pagar de una compra: se anula la compra' using errcode = 'PG212';
    end if;
    if new.anulado then
      if coalesce(trim(new.motivo_anulacion), '') = '' then
        raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
      end if;
      if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
        raise exception 'Ya esta pagado: se anula el pago' using errcode = 'PG210';
      end if;
      new.anulado_por := (select auth.uid());
      new.fecha_anulacion := now();
    end if;
    return new;
  end if;
  -- Lo que queda de algo ya anotado se debe igual, aunque el proveedor este desactivado.
  if new.queda_de_pago is not null or new.diferencia_de is not null then
    return new;
  end if;
  if new.recurrente_id is null then
    if new.medio_de_pago is not null then
      perform public.gastos_exigir_medio(new.medio_de_pago::text, null);
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, null);
    return new;
  end if;
  select * into fijo from public.gastos_recurrentes r
   where r.id = new.recurrente_id and r.local_id = new.local_id;
  if not found or ((select auth.uid()) is not null and not (
       fijo.activo and new.vencimiento > hoy
       and new.vencimiento >= coalesce(fijo.generar_desde, fijo.primer_vencimiento)
       and public.es_vencimiento_del_fijo(fijo.primer_vencimiento, fijo.frecuencia,
                                          new.vencimiento))) then
    raise exception 'Esa fecha no es un proximo pago del fijo' using errcode = 'PG211';
  end if;
  new.categoria_id := fijo.categoria_id;
  new.proveedor_id := fijo.proveedor_id;
  new.descripcion := fijo.descripcion;
  new.monto_centavos := fijo.monto_centavos;
  new.medio_de_pago := fijo.medio_de_pago;
  return new;
end
$$;

create or replace function public.reglas_de_edicion_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Los procesos y las compras tienen sus propias reglas.
  if (select auth.uid()) is null
     or coalesce(current_setting('manteca.desde_compras', true), '') = 'si' then
    return new;
  end if;
  if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
    raise exception 'Ya esta pagado: se corrige el pago' using errcode = 'PG216';
  end if;
  -- Con otra fecha, el proceso volveria a cargar el vencimiento original del fijo.
  if old.recurrente_id is not null
     and (new.vencimiento <> old.vencimiento or new.categoria_id <> old.categoria_id
          or new.proveedor_id is distinct from old.proveedor_id) then
    raise exception 'La fecha, la categoria y el proveedor son los del fijo'
      using errcode = 'PG217';
  end if;
  if new.categoria_id <> old.categoria_id
     or new.proveedor_id is distinct from old.proveedor_id then
    if old.compra_id is not null or old.diferencia_de is not null then
      raise exception 'Es lo por pagar de una compra: se anula la compra' using errcode = 'PG212';
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, old.proveedor_id);
  end if;
  if new.medio_de_pago is not null and new.medio_de_pago is distinct from old.medio_de_pago then
    perform public.gastos_exigir_medio(new.medio_de_pago::text, old.medio_de_pago::text);
  end if;
  return new;
end
$$;

create or replace function public.reporte_gastos_por_proveedor(desde date, hasta date)
returns table (proveedor_id uuid, proveedor text, gastos bigint, monto_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    select g.proveedor_id, coalesce(pr.nombre, 'Sin proveedor'),
           (count(*) filter (where not g.es_nota_de_credito))::bigint,
           sum(g.monto_centavos)::bigint
      from public.gastos g
      left join public.proveedores pr on pr.id = g.proveedor_id
     where g.local_id = public.local_del_usuario() and not g.anulado
       and g.fecha between desde and hasta
     group by g.proveedor_id, pr.nombre
     order by g.proveedor_id is null, 4 desc, 2;
end
$$;

-- 20261221160000_medida_en_uso_y_precio_del_insumo
-- En que se mide un insumo no cambia si esta en una receta, en una preparacion o en una compra; el
-- costo de referencia sigue al precio cargado ultimo y no a la ultima reactivacion; y un producto que
-- cambia de categoria no recupera despues sus precios viejos (pedido 242).

create or replace function public.insumos_reglas()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.unidad_de_uso is distinct from old.unidad_de_uso
     and (exists (select 1 from public.renglones_de_receta r where r.insumo_id = new.id)
          or exists (select 1 from public.renglones_de_preparacion r where r.insumo_id = new.id)
          or exists (select 1 from public.renglones_de_compra r
                       join public.formas_de_compra f on f.id = r.forma_de_compra_id
                      where f.insumo_id = new.id)) then
    raise exception 'Ese insumo ya esta en una receta o en una compra: no cambia en que se mide'
      using errcode = 'PI303';
  end if;
  return new;
end;
$$;

-- Cuando se cargo el precio: desactivar o reactivar la union no lo hace mas nuevo.
alter table public.proveedores_de_formas
  add column if not exists fecha_del_precio timestamptz not null default now();
alter table public.proveedores_de_formas disable trigger user;
update public.proveedores_de_formas set fecha_del_precio = fecha_actualizacion;
alter table public.proveedores_de_formas enable trigger user;

create or replace function public.proveedores_de_formas_reglas()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.proveedores p
                  where p.id = new.proveedor_id and p.local_id = new.local_id)
     or not exists (select 1 from public.formas_de_compra f
                     where f.id = new.forma_de_compra_id and f.local_id = new.local_id) then
    raise exception 'Ese proveedor o esa forma de compra no esta disponible' using errcode = 'PI301';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.formas_de_compra f
                                       where f.id = new.forma_de_compra_id and f.activo) then
    raise exception 'Reactiva primero la forma de compra' using errcode = 'PI304';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.proveedores p
                                       where p.id = new.proveedor_id and p.activo) then
    raise exception 'Reactiva primero el proveedor' using errcode = 'PI305';
  end if;
  if tg_op = 'INSERT'
     or new.precio_referencia_centavos is distinct from old.precio_referencia_centavos
     or new.activo is not distinct from old.activo then
    new.fecha_del_precio := now();
  else
    new.fecha_del_precio := old.fecha_del_precio;
  end if;
  return new;
end;
$$;

drop trigger if exists auditar on public.proveedores_de_formas;
create trigger auditar after insert or update on public.proveedores_de_formas
  for each row execute function public.auditar('fecha_del_precio');

create or replace function public.costo_de_insumos_comprados()
returns table(insumo_id uuid, costo_por_unidad numeric, origen text, fecha_origen date)
language sql stable set search_path to '' as $$
  select i.id,
         coalesce(ultima.costo, round(ref.precio_referencia_centavos / ref.contenido, 6)),
         case when ultima.costo is not null then 'compra'
              when ref.id is not null then 'referencia' end,
         ultima.fecha
    from public.insumos i
    left join lateral (
      select round(r.precio_unitario_centavos / f.contenido, 6) as costo, c.fecha
        from public.renglones_de_compra r
        join public.compras c on c.id = r.compra_id
        join public.formas_de_compra f on f.id = r.forma_de_compra_id
       where f.insumo_id = i.id and c.estado = 'recibida' and not c.anulado
         and r.precio_unitario_centavos > 0 and r.cantidad > 0
       order by c.fecha desc, c.fecha_creacion desc, r.fecha_creacion desc
       limit 1
    ) ultima on true
    left join lateral (
      select pf.id, pf.precio_referencia_centavos, f.contenido
        from public.proveedores_de_formas pf
        join public.formas_de_compra f on f.id = pf.forma_de_compra_id
        join public.proveedores p on p.id = pf.proveedor_id
       where f.insumo_id = i.id and f.activo and pf.activo and p.activo
         and pf.precio_referencia_centavos is not null
       order by pf.fecha_del_precio desc, pf.fecha_creacion desc
       limit 1
    ) ref on true;
$$;

create or replace function public.menu_escribir_producto(el_local uuid, datos jsonb)
returns uuid language plpgsql security definer set search_path to '' as $$
declare
  el_producto uuid := nullif(datos ->> 'id', '')::uuid;
  la_categoria uuid := (datos ->> 'categoria_id')::uuid;
  anterior uuid;
  siguiente integer;
begin
  if not exists (select 1 from public.categorias c
                  where c.id = la_categoria and c.local_id = el_local and c.activo) then
    raise exception 'La categoria no existe o esta desactivada' using errcode = 'PM106';
  end if;
  select coalesce(max(p.orden) + 1, 0) into siguiente
    from public.productos p where p.categoria_id = la_categoria;
  if el_producto is null then
    insert into public.productos (local_id, categoria_id, nombre, descripcion, etiqueta, orden)
    values (el_local, la_categoria, datos ->> 'nombre', nullif(datos ->> 'descripcion', ''),
            nullif(datos ->> 'etiqueta', '')::public.etiqueta_de_producto, siguiente)
    returning id into el_producto;
    return el_producto;
  end if;
  select p.categoria_id into anterior
    from public.productos p where p.id = el_producto and p.local_id = el_local and p.activo;
  if not found then
    raise exception 'No encontramos ese producto' using errcode = 'PM100';
  end if;
  update public.productos
     set categoria_id = la_categoria, nombre = datos ->> 'nombre',
         descripcion = nullif(datos ->> 'descripcion', ''),
         etiqueta = nullif(datos ->> 'etiqueta', '')::public.etiqueta_de_producto,
         orden = case when anterior = la_categoria then orden else siguiente end
   where id = el_producto;
  -- Sus precios eran de la categoria anterior: si vuelve, se cargan de nuevo.
  if anterior <> la_categoria then
    update public.precios set activo = false where producto_id = el_producto and activo;
  end if;
  return el_producto;
end
$$;

-- 20261221170000_auditoria_clara_y_por_rol
-- Auditoria mas clara (pedido 243): lo que se completa en la misma operacion va en el alta y no como
-- un cambio aparte, y lo vendido no guarda su costo. El encargado deja de ver ahi las cuentas y los
-- recargos, y tampoco lee los recargos. La reversa no devuelve los costos sacados de los registros.

create or replace function public.auditar()
returns trigger language plpgsql security definer set search_path to '' as $$
declare
  ignoradas text[] := array_append(tg_argv, 'fecha_actualizacion');
  fila jsonb := to_jsonb(new);
  autor uuid := coalesce(
    (select auth.uid()),
    nullif(current_setting('manteca.usuario', true), '')::uuid
  );
  antes jsonb;
  despues jsonb;
  nuevos jsonb;
  accion text;
begin
  if coalesce(current_setting('manteca.importando_excel', true), '') = 'si'
     and tg_table_name in ('ventas', 'pagos_de_venta') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    despues := fila - ignoradas;
    accion := 'alta';
  else
    select jsonb_object_agg(n.key, o.value), jsonb_object_agg(n.key, n.value)
      into antes, despues
      from jsonb_each(fila) n
      join jsonb_each(to_jsonb(old)) o on o.key = n.key
     where n.value is distinct from o.value
       and not (n.key = any (ignoradas));
    if antes is null then
      return new;
    end if;
    accion := case
      when despues ? 'anulado' and (despues ->> 'anulado')::boolean then 'anulacion'
      when despues ? 'activo' and not (despues ->> 'activo')::boolean then 'desactivacion'
      when despues ? 'activo' then 'reactivacion'
      else 'cambio'
    end;
    -- now() es la hora en que empezo la operacion: con la misma hora, el alta es de esta misma.
    if accion = 'cambio' then
      nuevos := despues;
      update public.auditoria a
         set despues = a.despues || nuevos
       where a.tabla = tg_table_name and a.registro_id = fila ->> 'id'
         and a.accion = 'alta' and a.fecha = now();
      if found then
        return new;
      end if;
    end if;
  end if;
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues, motivo)
  values (
    coalesce(fila ->> 'local_id', case when tg_table_name = 'locales' then fila ->> 'id' end)::uuid,
    autor,
    tg_table_name,
    fila ->> 'id',
    accion,
    antes,
    despues,
    case when accion = 'anulacion' then fila ->> 'motivo_anulacion' end
  );
  return new;
end
$$;

-- El costo de lo vendido es de Costos: en Auditoria lo leia cualquiera que entrara.
drop trigger if exists auditar on public.renglones_de_venta;
create trigger auditar after insert or update on public.renglones_de_venta
  for each row execute function public.auditar('costo_unitario_centavos');

update public.auditoria
   set antes = antes - 'costo_unitario_centavos', despues = despues - 'costo_unitario_centavos'
 where tabla = 'renglones_de_venta'
   and (antes ? 'costo_unitario_centavos' or despues ? 'costo_unitario_centavos');

alter policy "auditoria: el encargado o admin ve la de su local" on public.auditoria
  using (
    (select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario())
    and ((select public.es_admin_activo())
         or tabla not in ('perfiles', 'locales', 'configuracion_de_costos'))
  );

alter policy "configuracion_de_costos: el encargado o admin ve lo de su local"
  on public.configuracion_de_costos
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "configuracion_de_costos: el encargado o admin ve lo de su local"
  on public.configuracion_de_costos
  rename to "configuracion_de_costos: el admin activo ve lo de su local";
