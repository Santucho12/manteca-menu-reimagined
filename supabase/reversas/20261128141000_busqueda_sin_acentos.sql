-- Reversa: los buscadores vuelven a distinguir los acentos.
alter table public.insumos drop column if exists busqueda;
alter table public.proveedores drop column if exists busqueda;
alter table public.perfiles drop column if exists busqueda;
