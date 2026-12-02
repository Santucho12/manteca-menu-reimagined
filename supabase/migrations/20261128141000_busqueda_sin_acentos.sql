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
