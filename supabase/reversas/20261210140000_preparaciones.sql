-- Vuelve a antes de las preparaciones: se pierden las preparaciones y sus renglones.
drop function if exists public.preparaciones_guardar(jsonb);
create or replace function public.costo_de_insumos()
returns table (insumo_id uuid, costo_por_unidad numeric, origen text, fecha_origen date)
language sql stable set search_path = ''
as $$ select * from public.costo_de_insumos_comprados() $$;
drop table if exists public.renglones_de_preparacion;
alter table public.insumos drop column if exists rinde_preparacion;
alter table public.insumos drop column if exists es_preparacion;
