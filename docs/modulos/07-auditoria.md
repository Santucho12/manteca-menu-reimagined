# Auditoría

Módulo 17 de `PROPUESTA.md`. El mecanismo se construye en el segundo paso, junto con
Usuarios; la pantalla, en el décimo.

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo y se acordó
con Santiago el 2026-10-06. La parte técnica se escribe al construirlo.

## Para qué

Que de cualquier dato se pueda saber quién lo cargó, quién lo cambió y qué decía antes.

## Quién lo usa

Admin, y el Encargado desde el pedido 231. El Encargado no ve lo de las cuentas (Usuarios) ni los
cambios de los recargos, que tampoco ve en su módulo (pedido 243).

## Qué se registra

Cada alta, cambio, anulación, desactivación y reactivación de cualquier dato del sistema.

De cada registro se guarda:

| Dato | Detalle |
|---|---|
| Quién | La persona, o "el sistema" si fue un proceso automático |
| Cuándo | Fecha y hora |
| Qué | El módulo y el dato afectado |
| Tipo de acción | Alta, cambio, anulación, desactivación o reactivación |
| Antes y después | En un cambio, el valor anterior y el nuevo de lo que cambió |
| Motivo | En una anulación |

Mientras existió, la subida del Excel de Fudo fue la excepción a "cada alta": dejaba un solo
registro con el resumen (pedido 84). Se sacó en el pedido 89; los registros de subidas que haya
siguen leyéndose como "Ventas · Ventas de Fudo", con el período y la acción "Subida del Excel".

El detalle de qué registra cada módulo está en su propio archivo de `docs/modulos/`.

No se registran los ingresos al sistema ni las consultas. Nunca se guarda una contraseña.

## Pantallas

### Auditoría (`/admin/auditoria`)

- Lista de lo que pasó, de lo más nuevo a lo más viejo.
- Lo que se carga junto es una sola tarjeta: una venta con lo que llevó y cómo se pagó, un cierre
  con sus retiros, ingresos, gastos y tipos de venta, una compra con lo que trajo. El alta de esas partes no se lista aparte (se
  siguen guardando); sus cambios y anulaciones sí se ven. Los cambios de un mismo movimiento se
  cuentan en una sola frase.
- Filtros por persona, fechas y módulo (el de tipo de acción se sacó, 2026-11-22). La lista está paginada.
- Al abrir un registro se ve una frase que dice qué pasó («Ana anuló: Venta. Motivo: error de carga»), el
  valor anterior y el nuevo de cada campo, y el motivo si lo hay (2026-11-22, pedido 107).
- Cada movimiento de la lista lleva debajo sus datos: lo cargado o de qué a qué cambió. El detalle
  tiene un bloque «Qué hizo» que lo cuenta en frases con los datos (pedido 107).
- Desde un registro se puede ir al dato afectado: una venta y lo suyo llevan a su ficha.
- Nunca se muestra un código ni un nombre técnico: los pagos, los productos, lo que trajo una compra
  y las contraseñas se cuentan en palabras, y lo que se lee igual antes y después no es un cambio
  (pedido 243).

### En cada ficha del sistema

Cada gasto, cierre, venta a mano, producto y proveedor muestra quién lo cargó y cuándo, sin
entrar a Auditoría. La historia completa de ese dato se ve en Auditoría, filtrando.

## Reglas

1. Nada se borra en el sistema: se anula o se desactiva.
2. La auditoría no se puede editar ni borrar, ni siquiera por un admin.
3. Se guarda sin vencimiento.
4. El registro lo hace la base sola en cada escritura. No depende de que cada pantalla se
   acuerde de hacerlo.
5. Si una persona se desactiva o cambia de nombre, sus registros siguen asociados a ella.

## Casos de borde

- Un aumento masivo de precios genera un registro por cada precio cambiado, además del
  registro del aumento.
- Un cambio que no modifica ningún valor no genera registro.
- Lo que se completa en la misma operación que cargó el dato queda en el alta, no como un cambio
  aparte (pedido 243).
- Lo vendido no guarda en Auditoría lo que cuesta: eso es de Costos (pedido 243).

## Fuera de alcance

- Registrar ingresos, salidas y consultas.
- Historial propio dentro de cada ficha (salvo el de ediciones de una venta).
- Exportar la auditoría.
- Deshacer un cambio desde la auditoría.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Cómo se consulta | Una pantalla con todo, filtrable |
| Ingresos al sistema | No se registran |

## Diccionario (pedido 107)

El diccionario cubre todas las tablas que audita un trigger, con su módulo en el filtro, y todas
sus columnas con nombre en español; hay un test que lo comprueba.

## Parte técnica

El mecanismo se construyó con Usuarios (pedido 22): la tabla `auditoria`, el trigger
`auditar()` en cada tabla operativa y la lectura para el admin y el encargado de su local (el
encargado, sin `perfiles`, `locales` ni `configuracion_de_costos`: migración
`20261221170000_auditoria_clara_y_por_rol`). La pantalla
se construyó el 2026-10-09 (pedido 29); el detalle está en
`docs/superpowers/specs/2026-10-09-auditoria-design.md`.

- **Lectura legible:** `src/lib/auditoria/diccionario.ts` traduce cada tabla a su módulo y
  dato y cada columna a su nombre; la plata se ve en pesos, sí/no, fechas de Argentina, y los
  códigos de categoría, proveedor, producto, cierre y persona, con su nombre. Una tabla o
  columna nueva se muestra igual, con el nombre técnico.
- **Enlaces:** cada registro lleva al dato o a la pantalla que lo contiene.
- **Pantallas:** `/admin/auditoria` (últimos 7 días por defecto; persona, "El sistema",
  módulo y acción; paginada) y `/admin/auditoria/[id]` con el antes y el después.
- **Fichas:** gasto, proveedor y producto muestran "Cargado por", leído del registro de
  alta; el cierre ya mostraba quién lo cargó.
- También se registran y se filtran el reseteo y el cambio de contraseña.
- **Subida del Excel (pedido 84):** `ventas_importar_excel` enciende
  `manteca.importando_excel` (local a la transacción) y `auditar()` no escribe filas de
  `ventas` ni de `pagos_de_venta` mientras esté encendida. Al terminar inserta un registro
  `tabla = 'ventas'`, `accion = 'importacion'`, `registro_id = 'excel:<desde>:<hasta>'`, con
  `despues = {desde, hasta, dias, nuevas, actualizadas, iguales, anuladas, total_centavos}`.
  Si la subida falla, la transacción revierte también el registro. En pantalla,
  `datoDelRegistro`, `nombreDelDato` y `enlaceDe` (`src/lib/auditoria/textos.ts`) la tratan
  aparte. Pruebas: `tests/servicios/excel-en-el-sistema.base.test.ts`, los puros de
  `src/lib/auditoria` y `e2e/auditoria.spec.ts`.

## Ideas de avisos (pedido 126)

Ofrecidas el 2026-11-26 en la revisión del módulo, sin elegir todavía:

1. Un cierre editado por el admin después de cargado (últimos 7 días).
2. Un cambio de rol, una desactivación o un reseteo de contraseña hoy.
3. Un cambio de la tolerancia o de las horas de cierre de caja.
4. Un cambio de precio del menú de 30 % o más.
