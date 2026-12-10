-- Recargo sobre el costo en lugar de margen sobre el precio (Santiago, 2026-12-10, pedido 222):
-- costo $300 y precio $900 dan 200 %. Columnas nuevas, de arranque 186 % y 100 % (los
-- equivalentes de 65 % y 50 %); lo que ya habia se pasa a su recargo. Las de margen quedan sin uso.

alter table public.configuracion_de_costos
  add column if not exists recargo_objetivo_porcentaje integer not null default 186
    check (recargo_objetivo_porcentaje between 1 and 1000),
  add column if not exists recargo_minimo_porcentaje integer not null default 100
    check (recargo_minimo_porcentaje between 0 and 1000);

update public.configuracion_de_costos
   set recargo_objetivo_porcentaje = round(margen_objetivo_porcentaje * 100.0 / (100 - margen_objetivo_porcentaje)),
       recargo_minimo_porcentaje = round(margen_minimo_porcentaje * 100.0 / (100 - margen_minimo_porcentaje));

alter table public.configuracion_de_costos
  drop constraint if exists recargo_minimo_hasta_el_objetivo,
  add constraint recargo_minimo_hasta_el_objetivo
    check (recargo_minimo_porcentaje <= recargo_objetivo_porcentaje);

grant insert (recargo_objetivo_porcentaje, recargo_minimo_porcentaje)
  on table public.configuracion_de_costos to authenticated;
grant update (recargo_objetivo_porcentaje, recargo_minimo_porcentaje)
  on table public.configuracion_de_costos to authenticated;
