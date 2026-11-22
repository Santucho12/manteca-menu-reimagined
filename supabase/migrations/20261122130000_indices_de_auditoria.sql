-- Indices de la auditoria: la tabla crece con cada venta (cien mil filas en la base de pruebas) y
-- no tenia ninguno, asi que la lista, su cuenta, la historia de un dato y el "Cargado por" de cada
-- ficha recorrian todo (3,5 segundos solo para contar).
create index if not exists auditoria_por_fecha on public.auditoria (fecha desc, id desc);
create index if not exists auditoria_por_dato on public.auditoria (tabla, registro_id);
create index if not exists auditoria_por_persona on public.auditoria (usuario_id, fecha desc);
