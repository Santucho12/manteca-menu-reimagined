-- Reversa de 20261129180000_busqueda_de_gastos: saca la columna del buscador y deja la
-- auditoria de gastos como estaba.
drop trigger if exists auditar on public.gastos;
create trigger auditar after insert or update on public.gastos
  for each row execute function public.auditar('anulado_por', 'fecha_anulacion');

alter table public.gastos drop column if exists busqueda;
