-- Reversa: se saca la diferencia grande de la caja. Se pierde el monto que el admin haya elegido.
revoke update (diferencia_grande_centavos) on table public.configuracion_de_caja from authenticated;
alter table public.configuracion_de_caja drop column if exists diferencia_grande_centavos;
