-- Diferencia grande de la caja: el monto desde el cual la diferencia de un medio de un cierre se
-- avisa aparte en Inicio. Lo cambia el admin en Ajustes de caja, como la tolerancia; arranca en
-- $20.000.
alter table public.configuracion_de_caja
  add column if not exists diferencia_grande_centavos bigint not null default 2000000
  check (diferencia_grande_centavos > 0);

grant update (diferencia_grande_centavos) on table public.configuracion_de_caja to authenticated;
