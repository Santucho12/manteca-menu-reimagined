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
