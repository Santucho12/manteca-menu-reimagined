-- Reversa de 20261127120000_reportes_en_seis_apartados: no toca datos, solo saca las lecturas
-- nuevas de los reportes.

drop function if exists public.reporte_ventas_por_momento(date, date);
drop function if exists public.reporte_ventas_por_medio(date, date);
drop function if exists public.reporte_ventas_por_persona(date, date);
drop function if exists public.reporte_lo_que_no_se_cobro(date, date);
drop function if exists public.reporte_gastos_por_proveedor(date, date);
drop function if exists public.reporte_gastos_fijos(date, date);
drop function if exists public.reporte_productos_sin_ventas(date, date);
