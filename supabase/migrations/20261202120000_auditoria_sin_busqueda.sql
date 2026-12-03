-- La auditoria no anota la columna busqueda de perfiles, insumos y proveedores (pedido 208): la
-- calcula la base desde el nombre y no es un dato aparte, como ya pasa en gastos (pedido 173).
-- Solo cambia que columnas ignora cada disparador: no toca datos ni lo ya auditado.

drop trigger if exists auditar on public.perfiles;
create trigger auditar after insert or update on public.perfiles
  for each row execute function public.auditar('debe_cambiar_contrasena', 'pendiente', 'busqueda');

drop trigger if exists auditar on public.insumos;
create trigger auditar after insert or update on public.insumos
  for each row execute function public.auditar('busqueda');

drop trigger if exists auditar on public.proveedores;
create trigger auditar after insert or update on public.proveedores
  for each row execute function public.auditar('busqueda');
