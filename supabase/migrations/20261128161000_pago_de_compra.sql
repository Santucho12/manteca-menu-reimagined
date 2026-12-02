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
