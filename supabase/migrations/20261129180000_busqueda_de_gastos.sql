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
