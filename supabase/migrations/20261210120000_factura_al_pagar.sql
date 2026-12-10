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
