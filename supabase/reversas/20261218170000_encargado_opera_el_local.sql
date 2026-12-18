-- Vuelve a antes del encargado: todo lo que el pedido 231 abrio vuelve a ser solo del admin.
-- Se corre despues de la reversa de 20261218171000 (que usa trabaja_en_el_local). No borra datos.

do $$
declare
  funcion regprocedure;
  definicion text;
begin
  foreach funcion in array array[
    'public.caja_anotar_movimiento(jsonb)',
    'public.caja_anular_movimiento(uuid, text)',
    'public.caja_categorias_de_gasto()',
    'public.caja_estado_del_turno(timestamptz)',
    'public.caja_movimientos_del_turno(date, smallint)',
    'public.caja_tipos_para_vender()',
    'public.catalogo_para_vender()',
    'public.cierres_con_resultado(date, date, uuid)',
    'public.cierres_controles(date, date)',
    'public.cierres_editar_caja(uuid, jsonb)',
    'public.cierres_exigir_quien_carga()',
    'public.cierres_fondos_anteriores(uuid[])',
    'public.cierres_marcar_sin_abrir(date, boolean)',
    'public.cierres_turnos_pendientes(date, date, timestamptz)',
    'public.compras_exigir_admin()',
    'public.costos_de_productos()',
    'public.gastos_volver_a_por_pagar(uuid)',
    'public.menu_exigir_admin()',
    'public.notas_de_credito_cargar(jsonb)',
    'public.preparaciones_guardar(jsonb)',
    'public.recetas_guardar(jsonb)',
    'public.recetas_usar_la_del_producto(uuid, uuid)',
    'public.ventas_armar(uuid, jsonb)',
    'public.ventas_controlar_edicion(public.ventas, text)',
    'public.ventas_editar(uuid, jsonb, text)',
    'public.ventas_guardar_mostrador(jsonb)',
    'public.ventas_por_armar()',
    'public.ventas_validar_manual(uuid, jsonb)'
  ]::regprocedure[] loop
    definicion := pg_get_functiondef(funcion);
    definicion := replace(definicion, 'public.es_encargado_o_admin()', 'public.es_admin_activo()');
    definicion := replace(definicion, 'Solo quien lo anoto, el encargado o el admin puede anularlo',
                          'Solo quien lo anoto o el admin puede anularlo');
    execute definicion;
  end loop;
end $$;

comment on function public.compras_exigir_admin() is null;
comment on function public.menu_exigir_admin() is null;

alter policy "auditoria: el encargado o admin ve la de su local" on public.auditoria
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "auditoria: el encargado o admin ve la de su local" on public.auditoria
  rename to "auditoria: el admin activo ve la de su local";

alter policy "aumentos: el encargado o admin ve los de su local" on public.aumentos
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "aumentos: el encargado o admin ve los de su local" on public.aumentos
  rename to "aumentos: el admin activo ve los de su local";

alter policy "canales_de_venta: el encargado o admin ve los de su local" on public.canales_de_venta
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "canales_de_venta: el encargado o admin ve los de su local" on public.canales_de_venta
  rename to "canales_de_venta: el admin activo ve los de su local";

alter policy "categorias: el encargado o admin ve las de su local" on public.categorias
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "categorias: el encargado o admin ve las de su local" on public.categorias
  rename to "categorias: el admin activo ve las de su local";

alter policy "categorias_de_gasto: el encargado o admin ve las de su local" on public.categorias_de_gasto
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "categorias_de_gasto: el encargado o admin ve las de su local" on public.categorias_de_gasto
  rename to "categorias_de_gasto: el admin activo ve las de su local";

alter policy "compras: el encargado o admin ve lo de su local" on public.compras
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "compras: el encargado o admin ve lo de su local" on public.compras
  rename to "compras: el admin activo ve lo de su local";

alter policy "configuracion_de_caja: el encargado o admin ve la de su local" on public.configuracion_de_caja
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "configuracion_de_caja: el encargado o admin ve la de su local" on public.configuracion_de_caja
  rename to "configuracion_de_caja: el admin activo ve la de su local";

alter policy "configuracion_de_costos: el encargado o admin ve lo de su local" on public.configuracion_de_costos
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "configuracion_de_costos: el encargado o admin ve lo de su local" on public.configuracion_de_costos
  rename to "configuracion_de_costos: el admin activo ve lo de su local";

alter policy "controles: el encargado o admin ve los de su local" on public.controles_de_cierre
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "controles: el encargado o admin ve los de su local" on public.controles_de_cierre
  rename to "controles: el admin activo ve los de su local";

alter policy "costos_de_presentacion: el encargado o admin ve lo de su local" on public.costos_de_presentacion
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "costos_de_presentacion: el encargado o admin ve lo de su local" on public.costos_de_presentacion
  rename to "costos_de_presentacion: el admin activo ve lo de su local";

alter policy "dias sin abrir: el encargado o admin ve los de su local" on public.dias_sin_abrir
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "dias sin abrir: el encargado o admin ve los de su local" on public.dias_sin_abrir
  rename to "dias sin abrir: el admin activo ve los de su local";

alter policy "formas_apagadas: el encargado o admin ve las de su local" on public.formas_apagadas
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "formas_apagadas: el encargado o admin ve las de su local" on public.formas_apagadas
  rename to "formas_apagadas: el admin activo ve las de su local";

alter policy "formas_de_compra: el encargado o admin ve las de su local" on public.formas_de_compra
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "formas_de_compra: el encargado o admin ve las de su local" on public.formas_de_compra
  rename to "formas_de_compra: el admin activo ve las de su local";

alter policy "formas_de_compra: el encargado o admin carga en su local" on public.formas_de_compra
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "formas_de_compra: el encargado o admin carga en su local" on public.formas_de_compra
  rename to "formas_de_compra: el admin activo carga en su local";

alter policy "formas_de_compra: el encargado o admin cambia las de su local" on public.formas_de_compra
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "formas_de_compra: el encargado o admin cambia las de su local" on public.formas_de_compra
  rename to "formas_de_compra: el admin activo cambia las de su local";

alter policy "gastos: el encargado o admin ve los de su local" on public.gastos
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "gastos: el encargado o admin ve los de su local" on public.gastos
  rename to "gastos: el admin activo ve los de su local";

alter policy "gastos: el encargado o admin carga en su local" on public.gastos
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "gastos: el encargado o admin carga en su local" on public.gastos
  rename to "gastos: el admin activo carga en su local";

alter policy "gastos: el encargado o admin cambia los de su local" on public.gastos
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "gastos: el encargado o admin cambia los de su local" on public.gastos
  rename to "gastos: el admin activo cambia los de su local";

alter policy "gastos_por_pagar: el encargado o admin ve los de su local" on public.gastos_por_pagar
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_por_pagar: el encargado o admin ve los de su local" on public.gastos_por_pagar
  rename to "gastos_por_pagar: el admin activo ve los de su local";

alter policy "gastos_por_pagar: el encargado o admin carga en su local" on public.gastos_por_pagar
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_por_pagar: el encargado o admin carga en su local" on public.gastos_por_pagar
  rename to "gastos_por_pagar: el admin activo carga en su local";

alter policy "gastos_por_pagar: el encargado o admin cambia los de su local" on public.gastos_por_pagar
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_por_pagar: el encargado o admin cambia los de su local" on public.gastos_por_pagar
  rename to "gastos_por_pagar: el admin activo cambia los de su local";

alter policy "gastos_recurrentes: el encargado o admin ve los de su local" on public.gastos_recurrentes
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_recurrentes: el encargado o admin ve los de su local" on public.gastos_recurrentes
  rename to "gastos_recurrentes: el admin activo ve los de su local";

alter policy "gastos_recurrentes: el encargado o admin carga en su local" on public.gastos_recurrentes
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_recurrentes: el encargado o admin carga en su local" on public.gastos_recurrentes
  rename to "gastos_recurrentes: el admin activo carga en su local";

alter policy "gastos_recurrentes: el encargado o admin cambia los de su local" on public.gastos_recurrentes
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_recurrentes: el encargado o admin cambia los de su local" on public.gastos_recurrentes
  rename to "gastos_recurrentes: el admin activo cambia los de su local";

alter policy "insumos: el encargado o admin ve los de su local" on public.insumos
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "insumos: el encargado o admin ve los de su local" on public.insumos
  rename to "insumos: el admin activo ve los de su local";

alter policy "insumos: el encargado o admin carga en su local" on public.insumos
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "insumos: el encargado o admin carga en su local" on public.insumos
  rename to "insumos: el admin activo carga en su local";

alter policy "insumos: el encargado o admin cambia los de su local" on public.insumos
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "insumos: el encargado o admin cambia los de su local" on public.insumos
  rename to "insumos: el admin activo cambia los de su local";

alter policy "movimientos_de_caja: el encargado o admin ve los de su local" on public.movimientos_de_caja
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "movimientos_de_caja: el encargado o admin ve los de su local" on public.movimientos_de_caja
  rename to "movimientos_de_caja: el admin ve los de su local";

alter policy "pagos_de_venta: el encargado o admin ve los de su local" on public.pagos_de_venta
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "pagos_de_venta: el encargado o admin ve los de su local" on public.pagos_de_venta
  rename to "pagos_de_venta: el admin activo ve los de su local";

alter policy "postergaciones: el encargado o admin ve las de su local" on public.postergaciones_de_cierre
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "postergaciones: el encargado o admin ve las de su local" on public.postergaciones_de_cierre
  rename to "postergaciones: el admin activo ve las de su local";

alter policy "precios: el encargado o admin ve los de su local" on public.precios
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "precios: el encargado o admin ve los de su local" on public.precios
  rename to "precios: el admin activo ve los de su local";

alter policy "presentaciones: el encargado o admin ve las de su local" on public.presentaciones
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "presentaciones: el encargado o admin ve las de su local" on public.presentaciones
  rename to "presentaciones: el admin activo ve las de su local";

alter policy "productos: el encargado o admin ve los de su local" on public.productos
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "productos: el encargado o admin ve los de su local" on public.productos
  rename to "productos: el admin activo ve los de su local";

alter policy "proveedores: el encargado o admin ve los de su local" on public.proveedores
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores: el encargado o admin ve los de su local" on public.proveedores
  rename to "proveedores: el admin activo ve los de su local";

alter policy "proveedores: el encargado o admin carga en su local" on public.proveedores
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores: el encargado o admin carga en su local" on public.proveedores
  rename to "proveedores: el admin activo carga en su local";

alter policy "proveedores: el encargado o admin cambia los de su local" on public.proveedores
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores: el encargado o admin cambia los de su local" on public.proveedores
  rename to "proveedores: el admin activo cambia los de su local";

alter policy "proveedores_de_formas: el encargado o admin ve las de su local" on public.proveedores_de_formas
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores_de_formas: el encargado o admin ve las de su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el admin activo ve las de su local";

alter policy "proveedores_de_formas: el encargado o admin carga en su local" on public.proveedores_de_formas
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores_de_formas: el encargado o admin carga en su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el admin activo carga en su local";

alter policy "proveedores_de_formas: el encargado o admin cambia las de su local" on public.proveedores_de_formas
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores_de_formas: el encargado o admin cambia las de su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el admin activo cambia las de su local";

alter policy "recetas: el encargado o admin ve lo de su local" on public.recetas
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "recetas: el encargado o admin ve lo de su local" on public.recetas
  rename to "recetas: el admin activo ve lo de su local";

alter policy "renglones_de_compra: el encargado o admin ve lo de su local" on public.renglones_de_compra
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_compra: el encargado o admin ve lo de su local" on public.renglones_de_compra
  rename to "renglones_de_compra: el admin activo ve lo de su local";

alter policy "renglones_de_preparacion: el encargado o admin ve lo de su local" on public.renglones_de_preparacion
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_preparacion: el encargado o admin ve lo de su local" on public.renglones_de_preparacion
  rename to "renglones_de_preparacion: el admin activo ve lo de su local";

alter policy "renglones_de_receta: el encargado o admin ve lo de su local" on public.renglones_de_receta
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_receta: el encargado o admin ve lo de su local" on public.renglones_de_receta
  rename to "renglones_de_receta: el admin activo ve lo de su local";

alter policy "renglones_de_venta: el encargado o admin ve los de su local" on public.renglones_de_venta
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_venta: el encargado o admin ve los de su local" on public.renglones_de_venta
  rename to "renglones_de_venta: el admin activo ve los de su local";

alter policy "ventas: el encargado o admin ve las de su local" on public.ventas
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "ventas: el encargado o admin ve las de su local" on public.ventas
  rename to "ventas: el admin activo ve las de su local";

alter policy "cierres_de_caja: el encargado o admin revisa y anula los de su local" on public.cierres_de_caja
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));
alter policy "cierres_de_caja: el encargado o admin revisa y anula los de su local" on public.cierres_de_caja
  rename to "cierres_de_caja: el admin activo revisa y anula los de su local";


alter policy "locales: el encargado o admin ve su local" on public.locales
  using ((select public.es_admin_activo()) and id = (select public.local_del_usuario()));
alter policy "locales: el encargado o admin ve su local" on public.locales
  rename to "locales: el admin activo ve su local";

alter policy "cierres_de_caja: el encargado o admin ve los de su local y caja los suyos" on public.cierres_de_caja
  using (((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
         or (cargado_por = (select auth.uid()) and (select public.es_caja_activa())));
alter policy "cierres_de_caja: el encargado o admin ve los de su local y caja los suyos" on public.cierres_de_caja
  rename to "cierres_de_caja: el admin ve los de su local y caja los suyos";

drop policy if exists "fotos-del-menu: el encargado o admin sube a su local" on storage.objects;
drop policy if exists "fotos-del-menu: el admin activo sube a su local" on storage.objects;
create policy "fotos-del-menu: el admin activo sube a su local" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos-del-menu'
    and (select public.es_admin_activo())
    and (storage.foldername(name))[1] = (select public.local_del_usuario())::text
  );

drop function if exists public.trabaja_en_el_local();
drop function if exists public.es_encargado_o_admin();
