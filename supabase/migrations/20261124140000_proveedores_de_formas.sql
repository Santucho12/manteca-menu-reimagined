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
