# Roles y permisos (pedido 231) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tres roles: admin todo, encargado todo menos Reportes, Usuarios y ajustes, y caja con Ventas y Caja de todo el local.

**Architecture:** La base decide. `es_admin_activo()` queda solo para el admin. Lo del encargado pasa a `es_encargado_o_admin()`, y lo que ve la caja de todo el local, a `trabaja_en_el_local()`. Anular una venta pasa por `ventas_anular`. En el servidor, cada página y acción declara `caja`, `encargado` o `admin`. Las pantallas preguntan con `puedeEntrar(estado, pagina)`.

**Tech Stack:** Next.js 16, React 19, Supabase (Postgres, RLS), Vitest (`puros` y `base`) y Playwright.

**Spec:** `docs/superpowers/specs/2026-12-18-roles-y-permisos-design.md`

## Global Constraints

- TDD: primero el test, verlo fallar, después el código. Tests contra la base de pruebas, sin mocks.
- Función ≤ 20 líneas en `.ts`, componente ≤ 80 en `.tsx`, archivo ≤ 300 (ESLint).
- Nombres, base y textos en español rioplatense con voseo. Plata en centavos enteros.
- Nada se borra: se anula con motivo y queda en la auditoría.
- Las migraciones van en `supabase/migrations/` y al final de `supabase/schema.sql`, bajo
  `-- ---- <archivo> ----`. Se aplican a pruebas con `mcp__supabase-pruebas__apply_migration`.
  En la real, solo con el OK de Santiago.
- `PROPUESTA.md` no menciona que el sistema está preparado para varios locales.
- Al preparar un commit, cada archivo con su ruta; nunca `git add -A`.

## Review Focus

- Un encargado que escribe `/admin/reportes` o `/admin/usuarios` en la barra, o llama a la API: lo
  manda a Inicio y la base le rechaza reportes, cuentas y ajustes (Tareas 1 y 9).
- La caja anula una venta de ayer o de un turno ya cerrado: la base lo rechaza con `PV320`/`PV321`
  (Tarea 2).
- La caja edita a los 61 minutos: `PV318`; a los 45, sí (Tarea 2).
- Alguien de otro local o desactivado: no ve ventas, cierres ni perfiles (Tareas 1 y 2, con
  `adminOtroLocal` y `desactivado`).
- La caja lee los perfiles: ve a sus compañeros y no a los invitados que esperan rol (Tarea 2).

---

### Task 1: Base — el encargado opera el local

**Files:**
- Create: `supabase/migrations/20261218170000_encargado_opera_el_local.sql`
- Modify: `supabase/schema.sql` (al final)
- Test: en `tests/rls/` y `tests/reglas/` y `tests/servicios/`, los que hoy rechazan al encargado (lista en `grep -rln encargado tests`)

**Interfaces:**
- Produces: `public.es_encargado_o_admin()` y `public.trabaja_en_el_local()`, las dos `returns boolean`, `stable security definer`, `search_path = ''`, ejecutables por `authenticated`.

- [ ] **Step 1: Cambiar las pruebas.** En cada archivo, el caso positivo del admin pasa a `it.each(['admin', 'encargado'] as const)` y `'encargado'` sale de las listas de rechazo. Quedan como rechazo del encargado, y se agrega el caso si no existe: editar `perfiles`, cambiar `configuracion_de_caja`, cargar o cambiar `categorias_de_gasto`, `canales_de_venta` y `configuracion_de_costos`, `ventas_borrar_canal`, `ventas_ordenar_canales`, los `reporte_*` y los servicios de Usuarios (`roles-y-estado`, `contrasenas-y-datos`).
- [ ] **Step 2: Correrlas y verlas fallar.** `npx vitest run --project base tests/rls tests/reglas tests/servicios`. Lo esperado: fallan solo los casos de `encargado` positivos.
- [ ] **Step 3: Escribir la migración.**
  - Las dos funciones.
  - Un `alter policy … using (…) with check (…)` y un `alter policy … rename to …` por cada policy con `es_admin_activo()`, salvo las de solo admin. El nombre pasa de «el admin activo» a «encargado o admin».
  - Un `create or replace` por cada función que llama a `es_admin_activo()`, salvo `reportes_exigir_admin`, `ventas_borrar_canal` y `ventas_ordenar_canales`.
  - El Storage `fotos-del-menu`, el encargado también sube.
  - `comment on function` en `compras_exigir_admin` y `menu_exigir_admin`: hoy dejan al encargado.

  Las expresiones y los cuerpos se sacan de la base de pruebas, cambiando `es_admin_activo()` por `es_encargado_o_admin()` (`pg_policies`, `pg_get_functiondef`). En `caja_anular_movimiento` el texto pasa a «Solo quien lo anotó, el encargado o el admin puede anularlo».
- [ ] **Step 4: Aplicarla en pruebas y correr.** El mismo comando del Step 2: pasa todo.
- [ ] **Step 5: Commit** `feat: el encargado opera el local en la base (pedido 231)`.

### Task 2: Base — la caja ve el local, edita una hora y anula antes del cierre

**Files:**
- Create: `supabase/migrations/20261218171000_caja_ve_el_local.sql`
- Modify: `supabase/schema.sql`
- Test: `tests/rls/ventas.base.test.ts`, `tests/rls/cierres.base.test.ts`, `tests/rls/controles-de-cierre.base.test.ts`, `tests/rls/postergaciones.base.test.ts`, `tests/rls/perfiles.base.test.ts`, `tests/rls/gastos.base.test.ts`, `tests/reglas/cierres-resultado.base.test.ts`
- Create test: `tests/reglas/anular-venta.base.test.ts`, `tests/reglas/editar-venta-hora.base.test.ts`

**Interfaces:**
- Consumes: `trabaja_en_el_local()`, `es_encargado_o_admin()` (Task 1).
- Produces: `public.ventas_anular(la_venta uuid, el_motivo text) returns void`. Errores: `42501` sin permiso; `PV316` no está en el local; `PV320` «Solo se anulan las ventas de hoy del mostrador» (caja); `PV321` «El turno ya tiene su cierre: la anula el encargado o el admin» (caja). El motivo, Fudo y lo ya anulado siguen en `reglas_de_ventas` (`PV306`, `PV307`, `PV305`).

- [ ] **Step 1: Escribir las pruebas.**
  - La caja ve una venta de hace 3 días, sus pagos y renglones; el cierre, los controles y las postergaciones de otra persona; los gastos de los cierres del local; los perfiles del local, sin los invitados.
  - `cierres_con_resultado` le devuelve a la caja los cierres de otros.
  - `adminOtroLocal`, `invitado` y `desactivado` siguen sin ver nada.
  - `editar-venta-hora`: la caja edita una venta cobrada hace 45 minutos y no una de hace 61 (`PV318`).
  - `anular-venta`:
    - La caja anula una del mostrador de hoy sin cierre.
    - Una de ayer da `PV320`, igual que una venta a mano de hoy; con cierre del turno, `PV321`.
    - El encargado y el admin anulan una con cierre.
    - Sin motivo da `PV306`; el invitado, `42501`; de otro local, `PV316`.
    - La anulada queda con `anulado_por` y en la auditoría.
- [ ] **Step 2: Verlas fallar.** `npx vitest run --project base tests/rls tests/reglas/anular-venta.base.test.ts tests/reglas/editar-venta-hora.base.test.ts`
- [ ] **Step 3: Escribir la migración.**
  - Las policies de `ventas`, `pagos_de_venta`, `renglones_de_venta`, `cierres_de_caja`, `controles_de_cierre` y `postergaciones_de_cierre` (lectura) pasan a `trabaja_en_el_local() and local_id = local_del_usuario()`. Se borran las de «los últimos 30 minutos», «caja ve las suyas» y la de anular del admin.
  - `gastos: caja ve los de los cierres de su local`.
  - `perfiles` (lectura): el propio; todos los del local para el admin; y los del local que no son invitados para quien trabaja en el local.
  - `cierres_con_resultado` y `cierres_controles`: `trabaja_en_el_local() and c.local_id = local_del_usuario()`.
  - `ventas_controlar_edicion`: 60 minutos.
  - `ventas_anular`.
- [ ] **Step 4: Aplicarla y correr.** Pasa todo.
- [ ] **Step 5: Commit** `feat: la caja ve el local, edita una hora y anula antes del cierre (pedido 231)`.

### Task 3: Acceso — tipos de página, barra, insignias y traba

**Files:**
- Modify: `src/lib/acceso/estados.ts`, `src/lib/acceso/marco.ts`, `src/lib/acceso/servidor.ts` (`datosDelMarco`, pendientes), `src/lib/caja/dondeTraba.ts`, `src/lib/gastos/generacion.ts`, `src/app/admin/(panel)/layout.tsx`
- Test: `src/lib/acceso/estados.test.ts`, `src/lib/acceso/marco.test.ts`, `src/lib/caja/dondeTraba.test.ts` (o el que ya lo pruebe)

**Interfaces:**
- Produces:
  - `type Pagina = 'publica' | 'panel' | 'cuenta' | 'caja' | 'encargado' | 'admin' | 'cambiar-contrasena'`.
  - `puedeEntrar(estado: EstadoDeAcceso, pagina: Exclude<Pagina, 'publica'>): boolean`.
  - Permisos por página: `caja` y `cuenta` = caja, encargado y admin; `encargado` = encargado y admin; `admin` = admin.
  - `enlacesDelPanel('encargado')`: la lista del admin sin `reportes` ni `usuarios`. La de caja: Vender, Ventas, Cargar cierre, **Cierres** (`/admin/caja/mis-cierres`), Mi cuenta.

- [ ] **Step 1: Escribir las pruebas.**
  - `destinoDe('encargado','encargado')` es `null`, y `destinoDe('encargado','admin')` es `'/admin'`.
  - `destinoDe('caja','encargado')` es `'/admin'`, y `destinoDe('encargado','caja')` es `null`.
  - Los textos de `enlacesDelPanel('encargado')` y de `'caja'`.
  - `enlacesDelMarco('encargado', p)` lleva insignias.
  - La traba del encargado solo en `/admin/vender`.
  - `cuantosFijosGenerar` (o lo que use `generacion.ts`) también corre para el encargado.
- [ ] **Step 2: Verlas fallar.** `npx vitest run --project puros src/lib/acceso src/lib/caja src/lib/gastos`
- [ ] **Step 3: Implementar.** `datosDelMarco` calcula pendientes para encargado y admin; para el encargado, `costos` sin `debajoDelMinimo` (los usuarios ya salen 0 por RLS).
- [ ] **Step 4: Correr.** Pasa todo, y `npm run tipos`.
- [ ] **Step 5: Commit** `feat: tipos de página y barra para el encargado (pedido 231)`.

### Task 4: Cada pantalla y cada acción con su tipo

**Files:**
- Modify: cada `page.tsx` y `acciones*.ts` de `src/app/admin/(panel)` que hoy pide `'admin'`.
- Modify: `src/app/admin/(panel)/compras/pantallas.test.ts`, `gastos/editarPorPagar.test.ts`, `gastos/loQueVino.test.ts`
- Create test: `src/lib/acceso/paginas.test.ts`

**Interfaces:**
- Consumes: `Pagina` con `'encargado'` (Task 3).
- Siguen en `'admin'`:
  - Las páginas `usuarios/`, `reportes/**`, `costos/ajustes/` y `ventas/canales/**`.
  - Las acciones de `usuarios/acciones.ts`.
  - De `ventas/acciones.ts`, las de los canales.
  - De `caja/acciones.ts`: tolerancia, diferencia grande y horas.
  - De `gastos/acciones-de-configuracion.ts`, las de las categorías.
  - De `costos/acciones.ts`: `guardarPackagingDesdeElPanel` y `guardarMargenesDesdeElPanel`.
- Pasan a `'caja'`: `anularVentaDesdeElPanel`.

- [ ] **Step 1: Escribir `paginas.test.ts`.** Recorre `src/app/admin/(panel)` y junta los archivos con `'admin'` en `exigirPagina*` o `ejecutarAccion`. La lista tiene que ser exactamente la de arriba. Cambiar a `'encargado'` lo que esperan los tres tests de pantallas.
- [ ] **Step 2: Verlo fallar.** `npx vitest run --project puros src/lib/acceso/paginas.test.ts "src/app/admin/(panel)"`
- [ ] **Step 3: Cambiar `'admin'` por `'encargado'`** en el resto. Los botones de ajustes (Tipos de venta, Ajustes de caja, Categorías, Recargos y packaging) se muestran solo con `puedeEntrar(estado, 'admin')`.
- [ ] **Step 4: Correr.** Pasa, y `npm run tipos`.
- [ ] **Step 5: Commit** `feat: cada pantalla con su rol (pedido 231)`.

### Task 5: Inicio del encargado

**Files:**
- Create: `src/lib/inicio/delEncargado.ts`, `src/components/inicio/InicioEncargado.tsx`
- Modify: `src/lib/inicio/consultas.ts` (`datosDelInicioDelEncargado`), `src/app/admin/(panel)/page.tsx`
- Test: `src/lib/inicio/delEncargado.test.ts`

**Interfaces:**
- Produces:
  - `avisosDelEncargado(datos: DatosDeAvisos): DatosDeAvisos`: `pendientes: 0`, `debajoDelMinimo: undefined`.
  - `datosDelInicioDelEncargado(cliente, hoy): Promise<{ avisos: Aviso[] }>`: avisos, pagos y catálogo, sin reportes.

- [ ] **Step 1: Test.** Con datos que tienen 2 pendientes y 3 debajo del mínimo, `avisosDeInicio(avisosDelEncargado(datos))` no trae avisos de sección `usuarios` ni el de «recargo mínimo». Trae los demás.
- [ ] **Step 2: Verlo fallar.**
- [ ] **Step 3: Implementar.** `InicioEncargado`: encabezado «Inicio», subtítulo «Lo que hay que atender para comenzar el día.» y `<Avisos>`. La página: `estado === 'encargado'`.
- [ ] **Step 4: Correr.** Pasa, y `npm run tipos`.
- [ ] **Step 5: Commit** `feat: el inicio del encargado, sin la plata del mes (pedido 231)`.

### Task 6: Costos sin márgenes para el encargado

**Files:**
- Modify: `src/lib/costos/pantalla.ts` (o archivo nuevo `src/lib/costos/conMargenes.ts`), `src/app/admin/(panel)/costos/TablaDeCostos.tsx`, `costos/page.tsx`, `costos/productos/[id]/page.tsx`
- Test: `src/lib/costos/conMargenes.test.ts`

**Interfaces:**
- Produces:
  - `titulosDeCostos(conMargenes: boolean): string[]`: con márgenes, las 7 de hoy; sin, `['Producto','Presentación','Costo','Precio']`.
  - `filtrosQueSeOfrecen(conMargenes)`: sin márgenes, sin `'debajo'`.
  - `filtroPermitido(filtro, conMargenes)`: `'debajo'` sin márgenes pasa a `'todos'`.

- [ ] **Step 1: Tests de esas tres funciones.**
- [ ] **Step 2: Verlos fallar.**
- [ ] **Step 3: Implementar.**
  - `TablaDeCostos` recibe `conMargenes`. Sin márgenes, la tarjeta del celular muestra costo y precio en lugar de lo que deja.
  - La página: con `conMargenes = puedeEntrar(estado, 'admin')`, cifras, filtro y botón.
  - La receta: `LoQueDeja` sin `Deja` ni «Sugerido».
- [ ] **Step 4: Correr.** Pasa, y `npm run tipos`.
- [ ] **Step 5: Commit** `feat: costos sin márgenes para el encargado (pedido 231)`.

### Task 7: Ventas para la caja

**Files:**
- Modify: `src/lib/ventas/edicion.ts`, `src/lib/ventas/escritura.ts` (`anularVenta` por RPC), `src/lib/ventas/consultas.ts` (sale `ventasRecientes`, entra `turnoConCierre`), el mapa de errores de ventas, `src/app/admin/(panel)/ventas/page.tsx`, `ventas/[id]/page.tsx`, `ventas/acciones.ts`
- Test: `src/lib/ventas/edicion.test.ts`

**Interfaces:**
- Consumes: `ventas_anular` (Task 2).
- Produces:
  - `puedeEditar(venta, estado, ahora)`: encargado y admin siempre; caja, 60 minutos.
  - `puedeAnular(venta: { anulado; origen; fecha }, estado, hoy: string, turnoCerrado: boolean): boolean`.
  - `turnoConCierre(cliente, fecha: string, turno: number | null): Promise<boolean>`.

- [ ] **Step 1: Tests.**
  - `puedeEditar`: caja a los 59 min sí y a los 61 no; encargado, una de ayer, sí.
  - `puedeAnular`: caja hoy sin cierre, sí; con cierre, no; ayer, no; a mano, no. Encargado con cierre, sí. Fudo, nadie.
  - Los mensajes de `PV320` y `PV321` para la persona.
- [ ] **Step 2: Verlos fallar.**
- [ ] **Step 3: Implementar.**
  - La caja ve la pantalla con números y filtros, sin «Tipos de venta», que es solo del admin.
  - En la ficha: «Anular» con `puedeAnular` y «Editar» con `puedeEditar`.
  - Se saca lo de los 30 minutos y `ventasRecientes`.
- [ ] **Step 4: Correr.** Pasa, y `npm run tipos`.
- [ ] **Step 5: Commit** `feat: la caja ve, corrige y anula ventas (pedido 231)`.

### Task 8: Cierres para la caja

**Files:**
- Modify: `src/lib/caja/consultas.ts` (`misCierresDeLaSesion` → `cierresDelLocal`), `src/lib/caja/misCierres.ts`, `caja/mis-cierres/page.tsx`, `caja/cierres/[id]/page.tsx`, `caja/page.tsx`
- Test: `src/lib/caja/misCierres.test.ts`

**Interfaces:**
- Produces: `cierresDelLocal(cliente): Promise<FilaDeCierre[]>` (los últimos 60 del local, como hoy).

- [ ] **Step 1: Tests de los textos.** El chip («60 cierres», tope) y el título «Cierres».
- [ ] **Step 2: Verlos fallar.**
- [ ] **Step 3: Implementar.**
  - «Cierres», con subtítulo «Los del local: los tuyos y los de los demás.».
  - En el detalle, la caja ve las ventas del turno y lo anotado y sacado.
  - Editar y anular quedan para encargado y admin, y «Volver» depende del rol.
  - El aviso pasa a «¿Algo está mal? Avisale al encargado o a un administrador».
- [ ] **Step 4: Correr.** Pasa, y `npm run tipos`.
- [ ] **Step 5: Commit** `feat: la caja ve todos los cierres (pedido 231)`.

### Task 9: Usuarios — el rol Encargado

**Files:**
- Modify: `src/lib/usuarios/esquemas.ts`, `src/lib/usuarios/presentacion.ts`, `src/app/admin/(panel)/usuarios/operaciones.ts`, `usuarios/SelectorDeRol.tsx`
- Test: `src/lib/usuarios/presentacion.test.ts`, `tests/servicios/roles-y-estado.base.test.ts`

**Interfaces:**
- Produces: la acción `'darEncargado'` («Dar rol de Encargado»). Esquema `rol: z.enum(['invitado','caja','encargado','admin'], 'Elegí Pendiente, Caja, Encargado o Admin.')`.

- [ ] **Step 1: Tests.**
  - `accionesDisponibles` ofrece `darEncargado` a invitado, caja y admin, y no a quien ya es encargado.
  - El admin da el rol de encargado por el servicio, y el encargado no lo puede dar.
- [ ] **Step 2: Verlos fallar.**
- [ ] **Step 3: Implementar.** El selector con «Encargado» habilitado.
- [ ] **Step 4: Correr.** Pasa, y `npm run tipos`.
- [ ] **Step 5: Commit** `feat: el admin asigna el rol de encargado (pedido 231)`.

### Task 10: Pruebas en vivo

**Files:**
- Modify: `e2e/ayudas.ts` (`SESIONES.encargado`), `e2e/acceso.spec.ts`, `e2e/sidebar.spec.ts`, `e2e/ventas.spec.ts`, `e2e/prolijo.spec.ts`, `e2e/usuarios.spec.ts`
- Create: `e2e/roles.spec.ts`

- [ ] **Step 1: Escribir las pruebas.**
  - **Encargado:**
    - Ve su barra, sin Reportes ni Usuarios.
    - `/admin/reportes` y `/admin/usuarios` lo mandan a `/admin`.
    - Su Inicio no trae «Ventas del mes».
    - Costos sin «Recargo».
    - No ve «Tipos de venta» ni «Ajustes de caja».
    - Carga un gasto.
  - **Caja:**
    - Ventas con «Cobrado».
    - Anula una venta de hoy, con motivo.
    - Ve un cierre de otra persona en «Cierres».
  - **Admin:** da el rol Encargado.
  - Se actualizan las que esperaban los 30 minutos y «Mis cierres».
- [ ] **Step 2: Correrlas.** `npm run e2e -- e2e/roles.spec.ts e2e/acceso.spec.ts e2e/sidebar.spec.ts e2e/ventas.spec.ts e2e/usuarios.spec.ts --project=computadora --no-deps`, después de que `sesiones.setup` abra la del encargado. Pasa todo.
- [ ] **Step 3: Commit** `test: pruebas en vivo de los roles (pedido 231)`.

### Task 11: Documentación y skills

**Files:**
- Modify: `CLAUDE.md` («Datos y seguridad»), `docs/producto.md`, `docs/modulos/01-usuarios.md`, `05-ventas.md`, `06-cierres-de-caja.md`, `08-reportes.md`, `PROPUESTA.md`, `.claude/skills/{endpoint-staff,migracion-supabase,tests-rls,pre-finish,revision-logica,verificacion-funcional}/SKILL.md`, y los «Cómo funciona» en `src/lib/panel/ayudas*.ts` que hablan de los 30 minutos, de «solo el admin» o de contar a ciegas.

- [ ] **Step 1: Buscar los términos viejos.** `grep -rn -i "a ciegas\|30 minutos\|encargado\|solo el admin" CLAUDE.md PROPUESTA.md docs .claude/skills src/lib/panel`
- [ ] **Step 2: Reescribir cada regla** con la decisión, la fecha y el pedido.
- [ ] **Step 3: Volver a buscar.** Solo quedan menciones históricas.
- [ ] **Step 4: Commit** `docs: roles y permisos en las reglas y los módulos (pedido 231)`.

### Task 12: Cierre

- [ ] **Step 1:** `npm run verificar`, en primer plano y por partes si hace falta (memoria: 14 GB).
- [ ] **Step 2:** `npm run e2e` en los dos tamaños, con capturas del encargado y de la caja revisadas.
- [ ] **Step 3:** `PEDIDOS.md`: el 231 a Completados, con fecha y cómo se verificó.
- [ ] **Step 4:** Commit, y pedirle a Santiago el OK para la base real y para publicar.
