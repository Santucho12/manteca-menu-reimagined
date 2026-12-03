-- Reversa de 20261202120000_auditoria_sin_busqueda: los disparadores vuelven a anotar busqueda.

drop trigger if exists auditar on public.perfiles;
create trigger auditar after insert or update on public.perfiles
  for each row execute function public.auditar('debe_cambiar_contrasena', 'pendiente');

drop trigger if exists auditar on public.insumos;
create trigger auditar after insert or update on public.insumos
  for each row execute function public.auditar();

drop trigger if exists auditar on public.proveedores;
create trigger auditar after insert or update on public.proveedores
  for each row execute function public.auditar();
