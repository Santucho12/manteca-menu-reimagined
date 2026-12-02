-- Reversa: el tope vuelve a 50 %. Falla si alguna receta ya tiene mas de 50: hay que bajarla antes.
alter table public.recetas drop constraint if exists recetas_desperdicio_porcentaje_check;
alter table public.recetas add constraint recetas_desperdicio_porcentaje_check
  check (desperdicio_porcentaje between 0 and 50);
