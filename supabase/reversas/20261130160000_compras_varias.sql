-- Reversa de 20261130160000_compras_varias: saca la carga de varias compras juntas.
drop function if exists public.compras_cargar_varias(jsonb);
