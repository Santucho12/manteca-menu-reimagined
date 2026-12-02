-- Reversa: una categoria nueva vuelve a crearse oculta. No cambia las que ya existen.
alter table public.categorias alter column visible set default false;
