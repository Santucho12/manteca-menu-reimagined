-- Pedido 231: el encargado opera el local. Lo que hacia solo el admin pasa a
-- es_encargado_o_admin(), salvo Reportes, Usuarios y los ajustes del sistema (horas,
-- tolerancia y diferencia grande de la caja, categorias de gasto, tipos de venta, recargos y
-- packaging). es_admin_activo() sigue siendo solo del admin: lo nuevo que la use queda cerrado.

create or replace function public.es_encargado_o_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol in ('encargado', 'admin') and activo
  )
$$;

-- Quien trabaja en el local: caja, encargado o admin, activo. Lo usa lo que ve la caja.
create or replace function public.trabaja_en_el_local()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol in ('caja', 'encargado', 'admin') and activo
  )
$$;

revoke all on function public.es_encargado_o_admin() from public, anon;
revoke all on function public.trabaja_en_el_local() from public, anon;
grant execute on function public.es_encargado_o_admin() to authenticated;
grant execute on function public.trabaja_en_el_local() to authenticated;

-- Policies: lo que veia, cargaba y cambiaba el admin, ahora tambien el encargado. Quedan solo
-- del admin: perfiles (editar), configuracion_de_caja (cambiar), configuracion_de_costos,
-- costos_de_presentacion, categorias_de_gasto y canales_de_venta (cargar y cambiar). La de
-- perfiles (ver) y la de ventas (anular) las rehace la migracion siguiente.

alter policy "auditoria: el admin activo ve la de su local" on public.auditoria
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "auditoria: el admin activo ve la de su local" on public.auditoria
  rename to "auditoria: el encargado o admin ve la de su local";

alter policy "aumentos: el admin activo ve los de su local" on public.aumentos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "aumentos: el admin activo ve los de su local" on public.aumentos
  rename to "aumentos: el encargado o admin ve los de su local";

alter policy "canales_de_venta: el admin activo ve los de su local" on public.canales_de_venta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "canales_de_venta: el admin activo ve los de su local" on public.canales_de_venta
  rename to "canales_de_venta: el encargado o admin ve los de su local";

alter policy "categorias: el admin activo ve las de su local" on public.categorias
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "categorias: el admin activo ve las de su local" on public.categorias
  rename to "categorias: el encargado o admin ve las de su local";

alter policy "categorias_de_gasto: el admin activo ve las de su local" on public.categorias_de_gasto
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "categorias_de_gasto: el admin activo ve las de su local" on public.categorias_de_gasto
  rename to "categorias_de_gasto: el encargado o admin ve las de su local";

alter policy "compras: el admin activo ve lo de su local" on public.compras
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "compras: el admin activo ve lo de su local" on public.compras
  rename to "compras: el encargado o admin ve lo de su local";

alter policy "configuracion_de_caja: el admin activo ve la de su local" on public.configuracion_de_caja
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "configuracion_de_caja: el admin activo ve la de su local" on public.configuracion_de_caja
  rename to "configuracion_de_caja: el encargado o admin ve la de su local";

alter policy "configuracion_de_costos: el admin activo ve lo de su local" on public.configuracion_de_costos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "configuracion_de_costos: el admin activo ve lo de su local" on public.configuracion_de_costos
  rename to "configuracion_de_costos: el encargado o admin ve lo de su local";

alter policy "controles: el admin activo ve los de su local" on public.controles_de_cierre
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "controles: el admin activo ve los de su local" on public.controles_de_cierre
  rename to "controles: el encargado o admin ve los de su local";

alter policy "costos_de_presentacion: el admin activo ve lo de su local" on public.costos_de_presentacion
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "costos_de_presentacion: el admin activo ve lo de su local" on public.costos_de_presentacion
  rename to "costos_de_presentacion: el encargado o admin ve lo de su local";

alter policy "dias sin abrir: el admin activo ve los de su local" on public.dias_sin_abrir
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "dias sin abrir: el admin activo ve los de su local" on public.dias_sin_abrir
  rename to "dias sin abrir: el encargado o admin ve los de su local";

alter policy "formas_apagadas: el admin activo ve las de su local" on public.formas_apagadas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "formas_apagadas: el admin activo ve las de su local" on public.formas_apagadas
  rename to "formas_apagadas: el encargado o admin ve las de su local";

alter policy "formas_de_compra: el admin activo ve las de su local" on public.formas_de_compra
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "formas_de_compra: el admin activo ve las de su local" on public.formas_de_compra
  rename to "formas_de_compra: el encargado o admin ve las de su local";

alter policy "formas_de_compra: el admin activo carga en su local" on public.formas_de_compra
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "formas_de_compra: el admin activo carga en su local" on public.formas_de_compra
  rename to "formas_de_compra: el encargado o admin carga en su local";

alter policy "formas_de_compra: el admin activo cambia las de su local" on public.formas_de_compra
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "formas_de_compra: el admin activo cambia las de su local" on public.formas_de_compra
  rename to "formas_de_compra: el encargado o admin cambia las de su local";

alter policy "gastos: el admin activo ve los de su local" on public.gastos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos: el admin activo ve los de su local" on public.gastos
  rename to "gastos: el encargado o admin ve los de su local";

alter policy "gastos: el admin activo carga en su local" on public.gastos
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos: el admin activo carga en su local" on public.gastos
  rename to "gastos: el encargado o admin carga en su local";

alter policy "gastos: el admin activo cambia los de su local" on public.gastos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos: el admin activo cambia los de su local" on public.gastos
  rename to "gastos: el encargado o admin cambia los de su local";

alter policy "gastos_por_pagar: el admin activo ve los de su local" on public.gastos_por_pagar
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_por_pagar: el admin activo ve los de su local" on public.gastos_por_pagar
  rename to "gastos_por_pagar: el encargado o admin ve los de su local";

alter policy "gastos_por_pagar: el admin activo carga en su local" on public.gastos_por_pagar
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_por_pagar: el admin activo carga en su local" on public.gastos_por_pagar
  rename to "gastos_por_pagar: el encargado o admin carga en su local";

alter policy "gastos_por_pagar: el admin activo cambia los de su local" on public.gastos_por_pagar
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_por_pagar: el admin activo cambia los de su local" on public.gastos_por_pagar
  rename to "gastos_por_pagar: el encargado o admin cambia los de su local";

alter policy "gastos_recurrentes: el admin activo ve los de su local" on public.gastos_recurrentes
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_recurrentes: el admin activo ve los de su local" on public.gastos_recurrentes
  rename to "gastos_recurrentes: el encargado o admin ve los de su local";

alter policy "gastos_recurrentes: el admin activo carga en su local" on public.gastos_recurrentes
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_recurrentes: el admin activo carga en su local" on public.gastos_recurrentes
  rename to "gastos_recurrentes: el encargado o admin carga en su local";

alter policy "gastos_recurrentes: el admin activo cambia los de su local" on public.gastos_recurrentes
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "gastos_recurrentes: el admin activo cambia los de su local" on public.gastos_recurrentes
  rename to "gastos_recurrentes: el encargado o admin cambia los de su local";

alter policy "insumos: el admin activo ve los de su local" on public.insumos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "insumos: el admin activo ve los de su local" on public.insumos
  rename to "insumos: el encargado o admin ve los de su local";

alter policy "insumos: el admin activo carga en su local" on public.insumos
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "insumos: el admin activo carga en su local" on public.insumos
  rename to "insumos: el encargado o admin carga en su local";

alter policy "insumos: el admin activo cambia los de su local" on public.insumos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "insumos: el admin activo cambia los de su local" on public.insumos
  rename to "insumos: el encargado o admin cambia los de su local";

alter policy "movimientos_de_caja: el admin ve los de su local" on public.movimientos_de_caja
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "movimientos_de_caja: el admin ve los de su local" on public.movimientos_de_caja
  rename to "movimientos_de_caja: el encargado o admin ve los de su local";

alter policy "pagos_de_venta: el admin activo ve los de su local" on public.pagos_de_venta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "pagos_de_venta: el admin activo ve los de su local" on public.pagos_de_venta
  rename to "pagos_de_venta: el encargado o admin ve los de su local";

alter policy "postergaciones: el admin activo ve las de su local" on public.postergaciones_de_cierre
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "postergaciones: el admin activo ve las de su local" on public.postergaciones_de_cierre
  rename to "postergaciones: el encargado o admin ve las de su local";

alter policy "precios: el admin activo ve los de su local" on public.precios
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "precios: el admin activo ve los de su local" on public.precios
  rename to "precios: el encargado o admin ve los de su local";

alter policy "presentaciones: el admin activo ve las de su local" on public.presentaciones
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "presentaciones: el admin activo ve las de su local" on public.presentaciones
  rename to "presentaciones: el encargado o admin ve las de su local";

alter policy "productos: el admin activo ve los de su local" on public.productos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "productos: el admin activo ve los de su local" on public.productos
  rename to "productos: el encargado o admin ve los de su local";

alter policy "proveedores: el admin activo ve los de su local" on public.proveedores
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores: el admin activo ve los de su local" on public.proveedores
  rename to "proveedores: el encargado o admin ve los de su local";

alter policy "proveedores: el admin activo carga en su local" on public.proveedores
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores: el admin activo carga en su local" on public.proveedores
  rename to "proveedores: el encargado o admin carga en su local";

alter policy "proveedores: el admin activo cambia los de su local" on public.proveedores
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores: el admin activo cambia los de su local" on public.proveedores
  rename to "proveedores: el encargado o admin cambia los de su local";

alter policy "proveedores_de_formas: el admin activo ve las de su local" on public.proveedores_de_formas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores_de_formas: el admin activo ve las de su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el encargado o admin ve las de su local";

alter policy "proveedores_de_formas: el admin activo carga en su local" on public.proveedores_de_formas
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores_de_formas: el admin activo carga en su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el encargado o admin carga en su local";

alter policy "proveedores_de_formas: el admin activo cambia las de su local" on public.proveedores_de_formas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "proveedores_de_formas: el admin activo cambia las de su local" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el encargado o admin cambia las de su local";

alter policy "recetas: el admin activo ve lo de su local" on public.recetas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "recetas: el admin activo ve lo de su local" on public.recetas
  rename to "recetas: el encargado o admin ve lo de su local";

alter policy "renglones_de_compra: el admin activo ve lo de su local" on public.renglones_de_compra
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_compra: el admin activo ve lo de su local" on public.renglones_de_compra
  rename to "renglones_de_compra: el encargado o admin ve lo de su local";

alter policy "renglones_de_preparacion: el admin activo ve lo de su local" on public.renglones_de_preparacion
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_preparacion: el admin activo ve lo de su local" on public.renglones_de_preparacion
  rename to "renglones_de_preparacion: el encargado o admin ve lo de su local";

alter policy "renglones_de_receta: el admin activo ve lo de su local" on public.renglones_de_receta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_receta: el admin activo ve lo de su local" on public.renglones_de_receta
  rename to "renglones_de_receta: el encargado o admin ve lo de su local";

alter policy "renglones_de_venta: el admin activo ve los de su local" on public.renglones_de_venta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_venta: el admin activo ve los de su local" on public.renglones_de_venta
  rename to "renglones_de_venta: el encargado o admin ve los de su local";

alter policy "ventas: el admin activo ve las de su local" on public.ventas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "ventas: el admin activo ve las de su local" on public.ventas
  rename to "ventas: el encargado o admin ve las de su local";

alter policy "cierres_de_caja: el admin activo revisa y anula los de su local" on public.cierres_de_caja
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "cierres_de_caja: el admin activo revisa y anula los de su local" on public.cierres_de_caja
  rename to "cierres_de_caja: el encargado o admin revisa y anula los de su local";


alter policy "locales: el admin activo ve su local" on public.locales
  using ((select public.es_encargado_o_admin()) and id = (select public.local_del_usuario()));
alter policy "locales: el admin activo ve su local" on public.locales
  rename to "locales: el encargado o admin ve su local";

alter policy "cierres_de_caja: el admin ve los de su local y caja los suyos" on public.cierres_de_caja
  using (((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
         or (cargado_por = (select auth.uid()) and (select public.es_caja_activa())));
alter policy "cierres_de_caja: el admin ve los de su local y caja los suyos" on public.cierres_de_caja
  rename to "cierres_de_caja: el encargado o admin ve los de su local y caja los suyos";

-- En storage.objects Supabase no deja alter policy (no somos duenos): se borra y se crea.
drop policy if exists "fotos-del-menu: el admin activo sube a su local" on storage.objects;
drop policy if exists "fotos-del-menu: el encargado o admin sube a su local" on storage.objects;
create policy "fotos-del-menu: el encargado o admin sube a su local" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos-del-menu'
    and (select public.es_encargado_o_admin())
    and (storage.foldername(name))[1] = (select public.local_del_usuario())::text
  );

-- Funciones: las que preguntaban por el admin pasan a preguntar por el encargado o el admin.
-- Se rehacen desde su definicion actual, cambiando solo esa pregunta (y el mensaje de
-- caja_anular_movimiento). Quedan solo del admin reportes_exigir_admin, ventas_borrar_canal
-- y ventas_ordenar_canales.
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
    if position('public.es_admin_activo()' in definicion) = 0 then
      raise exception 'La funcion % ya no pregunta por el admin', funcion;
    end if;
    definicion := replace(definicion, 'public.es_admin_activo()', 'public.es_encargado_o_admin()');
    definicion := replace(definicion, 'Solo quien lo anoto o el admin puede anularlo',
                          'Solo quien lo anoto, el encargado o el admin puede anularlo');
    execute definicion;
  end loop;
end $$;

comment on function public.compras_exigir_admin() is
  'Desde el pedido 231 deja pasar al encargado y al admin: el nombre quedo de antes.';
comment on function public.menu_exigir_admin() is
  'Desde el pedido 231 deja pasar al encargado y al admin: el nombre quedo de antes.';
