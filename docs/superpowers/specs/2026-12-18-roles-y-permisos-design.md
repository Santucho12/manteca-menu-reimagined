# Roles y permisos: admin, encargado y caja (pedido 231)

Santiago, 2026-12-18. Tres roles: **admin** ve y hace todo; **encargado** hace todo menos
Reportes, Usuarios y los ajustes del sistema; **caja** vende, ve las ventas y los cierres y usa
la caja. Reemplaza la regla de `CLAUDE.md` en la que el encargado no entraba a nada (pedido 89) y
la caja contaba a ciegas (pedidos 89 y 102).

## Por qué

El local tiene una persona a cargo del día que hoy no puede usar el sistema sin ser admin, y
ser admin le da los reportes del negocio y el manejo de las cuentas. La caja, por su lado,
necesita ver lo que vendió y corregir o anular una venta mal cobrada sin depender del admin.

## Lo que decidió Santiago

### Admin

Todo, sin cambios: todos los módulos, Reportes, Usuarios, Auditoría y los ajustes del sistema.
Anula cualquier venta, también después del cierre.

### Encargado

**Puede:** Inicio con avisos y pendientes; vender; ver, corregir y anular ventas con motivo, también
después del cierre; Caja (ingresar, retirar, gastos de la caja, cargar cierres); Control de
cierres (ver, editar y anular cierres, marcar días sin abrir); Gastos (cargar, pagar, gastos
fijos); Compras, pagos a proveedores y notas de crédito; Proveedores, Materia prima y Recetas;
el Menú entero, también los precios.

**No puede:** Reportes; ver la plata del mes en Inicio ni los márgenes en Costos; Usuarios y roles;
los ajustes del sistema.

### Caja

**Puede:** vender; ver todas las ventas, de hoy y anteriores, con sus totales (deja de contar a
ciegas, decisión de Santiago); corregir una venta durante la primera hora, con motivo; anular
ventas con motivo, las de hoy y antes de cargar el cierre de su turno; desde Caja, ingresar y
retirar dinero y cargar gastos pagados con la caja; cargar el cierre de su turno; ver todos los
cierres, los suyos y los de los demás.

**No puede:** anular después de cargado el cierre de ese turno; Control de cierres ni ajustes de
la caja; Gastos, Reportes, Compras, Proveedores, Materia prima, Costos, Menú, Usuarios ni
Auditoría.

**Para todos:** cada anulación y cada cambio queda en la auditoría con quién, cuándo y por qué.

## Lo que decidí yo (para revisar)

1. **Auditoría: el encargado la ve.** «Todo menos Reportes»; es solo lectura. Se cambia en una
   línea si Santiago prefiere que sea solo del admin.
2. **Qué son los ajustes del sistema:** las horas de cierre, la tolerancia y la diferencia grande
   de la caja; las categorías de gasto; los tipos de venta; los recargos y el packaging de Costos.
   Los gastos fijos son parte de Gastos: el encargado los carga y los cambia.
3. **Los nombres de las personas se ven entre todos los del local.** Para mostrar quién vendió y
   quién cargó cada cierre, la caja y el encargado leen los perfiles de su local (nombre, rol y
   email). Las cuentas que esperan rol (invitados) las sigue viendo solo el admin. La pantalla
   Usuarios y todo cambio de cuentas siguen siendo del admin.
4. **La caja anula solo ventas del mostrador** (las que se cobran en la caja), de hoy, con el
   turno todavía sin cierre. Una venta a mano o de Fudo no la anula la caja.
5. **Corregir una venta en la primera hora vale aunque el turno ya tenga su cierre:** es lo que
   Santiago decidió el 2026-11-21 para los 30 minutos y se mantiene con la hora.
6. **Anular pasa por una sola función de la base, `ventas_anular`,** para los tres roles. Se saca
   la policy que dejaba al admin cambiar una venta directo: ningún código la usaba para otra cosa.
7. **Cargar el cierre sigue sin mostrar lo esperado.** La caja ve los totales en Ventas y, al
   guardar, el resultado en el detalle del cierre, como hoy.
8. **«Mis cierres» pasa a «Cierres»** para la caja: todos los del local, en la misma dirección.
9. **El Inicio del encargado:** solo «Para atender», sin «Asignar rol» (Usuarios) ni «debajo del
   recargo mínimo» (es un margen). Las insignias de la barra siguen la misma regla.
10. **Costos para el encargado:** producto, presentación, costo y precio; arriba, «Sin costo». Sin
    recargo, ganancia, sugerido ni «Debajo del mínimo», y sin el botón «Recargos y packaging». La
    receta de un producto, igual.
11. **El encargado genera los gastos fijos al entrar,** como el admin: carga gastos.

## Cómo se arma

### Base (una migración)

- **Dos funciones nuevas:** `es_encargado_o_admin()` (perfil activo con rol admin o encargado) y
  `trabaja_en_el_local()` (activo con rol caja, encargado o admin). Las dos `security definer`,
  `stable`, con `search_path = ''` y ejecutables por `authenticated`.
- **`es_admin_activo()` sigue siendo solo del admin.** Lo que hacen el admin y el encargado pasa a
  `es_encargado_o_admin()`. Así, lo que en el futuro use `es_admin_activo()` por costumbre queda
  cerrado para el encargado (falla del lado seguro).
- **Policies que pasan al encargado** (se cambia la expresión con `alter policy` y el nombre dice
  «encargado o admin»): todas las que hoy usan `es_admin_activo()`, salvo las de solo admin.
- **Solo admin:** `perfiles` (editar), `configuracion_de_caja` (cambiar), `configuracion_de_costos`
  (cargar y cambiar), `categorias_de_gasto` (cargar y cambiar), `canales_de_venta` (cargar y
  cambiar), y las funciones `reportes_exigir_admin`, `ventas_borrar_canal` y
  `ventas_ordenar_canales`.
- **Lo que la caja ve de todo el local** (con `trabaja_en_el_local()`): `ventas`, `pagos_de_venta`,
  `renglones_de_venta`, `cierres_de_caja`, `controles_de_cierre`, `postergaciones_de_cierre`, los
  `gastos` de los cierres y los `perfiles` del local (menos los invitados, que solo ve el admin).
  Se borran las policies de «los últimos 30 minutos» y de «los suyos».
- **Funciones** que hoy preguntan por el admin: pasan a `es_encargado_o_admin()` (Caja, Vender,
  cierres, compras, menú, recetas, preparaciones, notas de crédito, costos, `gastos_volver_a_por_pagar`,
  `ventas_validar_manual`). `cierres_con_resultado` y `cierres_controles` muestran a la caja los
  cierres de todo el local.
- **Editar una venta:** `ventas_controlar_edicion` da a la caja 60 minutos en lugar de 30.
- **Anular una venta:** `ventas_anular(la_venta, el_motivo)`, `security definer`. La caja: solo
  del mostrador, de hoy (Argentina) y sin cierre de ese turno; si no, `PV324` («Solo se anulan las
  ventas de hoy») o `PV325` («El turno ya tiene su cierre: la anula el encargado o el admin»). El
  admin y el encargado: cualquiera de su local. El motivo, Fudo y la auditoría los sigue
  controlando `reglas_de_ventas`.
- **Fotos del menú** (Storage): el encargado también sube.
- Todo se agrega a `supabase/schema.sql`. Se aplica en la base de pruebas; en la real, cuando
  Santiago lo autorice.

### Servidor y pantallas

- **Tipos de página:** `caja` (caja, encargado y admin), `encargado` (encargado y admin), `admin`
  (solo admin), `cuenta` (los tres). Cada página y cada acción declara el suyo; las de solo admin
  son Usuarios, Reportes, los tipos de venta, los ajustes de la caja, las categorías de gasto y los
  recargos y packaging de Costos.
- **Barra lateral:** el encargado ve la del admin sin Reportes ni Usuarios. La caja: Vender,
  Ventas, Cargar cierre, Cierres y Mi cuenta. Las insignias del encargado salen de los mismos
  avisos que su Inicio.
- **Botones de ajustes** (Tipos de venta, Ajustes de caja, Categorías, Recargos y packaging): solo
  los ve el admin.
- **Ventas:** la caja ve la pantalla del admin (números del período, filtros y lista), sin «Tipos de
  venta». En la ficha, «Editar» para la caja en la primera hora y «Anular» cuando se puede.
- **Caja:** «Cierres» con todos los cierres; el detalle muestra a la caja también las ventas del
  turno, sin editar ni anular.
- **Usuarios:** «Encargado» se elige en el selector de rol, como Caja y Admin.
- **Inicio:** el encargado ve «Para atender» y nada de la plata del mes.
- **Costos:** el encargado ve la tabla sin márgenes y la receta sin lo que deja.
- La traba del mostrador: el encargado la ve como el admin, solo en Vender.

## Pruebas

- **Base (`*.base.test.ts`):** cada lista de roles que hoy rechaza al encargado pasa a aceptarlo, salvo
  en lo de solo admin, que gana su prueba de rechazo (perfiles, ajustes de caja, categorías, tipos
  de venta, recargos y reportes). La caja: ve todas las ventas y los cierres del local, edita
  dentro de la hora y no después, anula una de hoy sin cierre y no una de ayer ni una con cierre.
  El invitado y el desactivado siguen sin nada.
- **Puros:** permisos por página, enlaces de cada rol, qué ve el encargado en Inicio y en Costos,
  cuándo se ofrece editar y anular.
- **Prueba en vivo:** el encargado entra, ve sus secciones, no llega a Reportes ni a Usuarios y no ve
  los márgenes; la caja ve los totales de Ventas, anula una venta de hoy y ve todos los cierres; el
  admin asigna el rol Encargado.

## Fuera de alcance

- Que la caja vea lo esperado al cargar el cierre.
- Esconder los totales de Ventas al encargado (los ve: es parte de vender y anular).
- Roles por local o permisos a medida por persona.

## Restricciones de todo el pedido

- TDD: primero el test, verlo fallar, después el código. Tests reales contra la base de pruebas,
  sin mocks.
- Función ≤ 20 líneas en `.ts`, componente ≤ 80 en `.tsx`, archivo ≤ 300 (lo controla ESLint).
- Nombres, base y textos en español rioplatense con voseo. Plata en centavos enteros.
- Nada se borra: se anula con motivo y queda en la auditoría.
- Aplicar la migración a la base real y publicar lo decide Santiago, aparte.
- `PROPUESTA.md` es para el cliente: no se menciona que el sistema está preparado para varios
  locales.

## Ajustes al construir (2026-12-18)

- Los códigos de la anulación son `PV324` y `PV325`: `PV320` y `PV321` ya existían.
- `renglones_de_venta.costo_unitario_centavos` no se lee con sesión: el costo de lo vendido es un
  dato de márgenes.
- «Se anotó y se sacó», en el detalle de un cierre, queda para el encargado y el admin: la base no
  le deja leer `movimientos_de_caja` a la caja y es un dato de control.
- El ticket promedio del aviso de ventas fuera de lo normal sale de `ventas_totales`, que también
  lee el encargado, y no del reporte por día, que es solo del admin.
