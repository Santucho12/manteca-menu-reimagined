-- Reversa: se sacan los indices de la auditoria. No se pierde ningun dato.
drop index if exists public.auditoria_por_persona;
drop index if exists public.auditoria_por_dato;
drop index if exists public.auditoria_por_fecha;
