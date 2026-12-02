-- El desperdicio de una receta llega hasta el 100 %, que duplica su costo (Santiago, 2026-11-28).
-- Antes el tope era 50 %.
alter table public.recetas drop constraint if exists recetas_desperdicio_porcentaje_check;
alter table public.recetas add constraint recetas_desperdicio_porcentaje_check
  check (desperdicio_porcentaje between 0 and 100);
