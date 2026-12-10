-- Vuelve al margen: borra las columnas del recargo (lo guardado en ellas se pierde).
alter table public.configuracion_de_costos
  drop constraint if exists recargo_minimo_hasta_el_objetivo,
  drop column if exists recargo_objetivo_porcentaje,
  drop column if exists recargo_minimo_porcentaje;
