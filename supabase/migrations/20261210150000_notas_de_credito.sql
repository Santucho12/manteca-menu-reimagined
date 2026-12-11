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

