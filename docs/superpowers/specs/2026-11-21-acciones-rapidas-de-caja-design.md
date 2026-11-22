# Acciones rápidas de la caja (pedido 105)

Acordado con Santiago en el chat, el 2026-11-21, después de revisar el módulo de cierres.

## Qué

Lo que sale o entra de la caja durante el turno se anota en el momento y viene cargado en el
cierre de ese turno.

- **Retiro:** monto y quién retiró. Queda en la caja.
- **Ingreso:** plata que se mete en la caja durante el turno (por ejemplo, cambio): monto y de
  dónde vino. Queda en la caja y suma a lo esperado del efectivo.
- **Gasto con la caja:** monto, qué se pagó y la categoría, obligatoria. Es un gasto: aparece en
  Gastos en ese momento, con medio «Efectivo de la caja». El proveedor lo agrega el admin después,
  en Gastos, aunque la categoría lo pida.

## Decisiones (Santiago)

| Tema | Decisión |
|---|---|
| Dónde se anota | En Caja, arriba de todo y al lado de «Cargar cierre»: Control de cierres para el admin y Mis cierres para Caja |
| Al cerrar | Lo anotado viene cargado y se puede corregir o sacar, como cualquier renglón |
| Un gasto que se saca al cerrar | Queda anulado en Gastos, con motivo automático |
| Lo que se anotó y no quedó | El admin lo ve en el detalle del cierre |
| La categoría | Obligatoria al anotar y al agregar un gasto al cerrar: la pantalla la pide siempre y la base valida la que se elige (del local, activa, no la de sistema). Un gasto del cierre que llega sin categoría queda «Sin clasificar», como antes del pedido, para no romper lo que ya existía |
| Los gastos de la caja en Gastos | Dicen de qué turno son y quién los anotó |
| Ingresos | Sí, como tercer botón |

## Reglas

1. Lo anotado va al turno donde iría una venta en ese momento (`caja_estado_del_turno`): lo que se
   anota mientras se posterga el cierre queda en el turno que se está por cerrar. Con la caja de
   hoy ya cerrada, no se anota (`PC313`).
2. Anotan Caja y el admin. Anula quien lo anotó o el admin, con motivo, mientras su turno no tenga
   cierre. Después se corrige editando el cierre (`PC318`).
3. Lo que se anotó mientras se cargaba el cierre, y la persona no llegó a ver, entra solo: pasó.
4. Anular un cierre devuelve al turno los gastos anotados en el momento (no se anulan) y anula los
   que se agregaron al cerrar, como hoy. Los retiros e ingresos anotados vuelven a quedar libres.
   Lo anotado que se vio al cargar y se sacó queda anulado, con motivo; al editar pasa lo mismo.
5. El efectivo esperado pasa a ser: fondo inicial + ventas en efectivo + ingresos − retiros − gastos.
6. Caja sigue a ciegas: ve lo anotado del turno abierto, nunca lo vendido.
7. En Gastos, un gasto de la caja no cambia monto, fecha, medio ni turno, ni se anula suelto: se
   corrige desde la caja o el cierre (`PC305` y `PC306` valen también antes del cierre).

## Base (`20261121130000_acciones_rapidas_de_caja`)

- `movimientos_de_caja`: retiros e ingresos anotados en el turno (local, fecha, turno, tipo, monto,
  detalle, quién, anulación). El admin del local los lee; Caja, por función.
- `ingresos_de_caja`: los ingresos de cada cierre, como `retiros_de_caja`. Los dos llevan
  `movimiento_id` cuando el renglón vino de lo anotado.
- `gastos.turno` y `gastos.anotado_en_el_turno`: sin grant de escritura; solo los escriben las
  funciones de la caja.
- Funciones: `caja_anotar_movimiento`, `caja_anular_movimiento`, `caja_movimientos_del_turno`
  y `caja_categorias_de_gasto` (sin la de sistema); y, internas (nadie las ejecuta desde afuera),
  `cierres_guardar_salidas` (lo comparten guardar y editar) con `cierres_guardar_movimientos`,
  `cierres_guardar_gastos`, `cierres_auditar_salidas` y `caja_exigir_categoria`.
- Cambian: `cierres_guardar_caja`, `cierres_editar_caja` (los gastos se actualizan en su lugar,
  con su categoría, en vez de anularse y rehacerse), `cierres_con_resultado` (suma
  `ingresos_centavos`), `reglas_de_gastos` y `anular_gastos_del_cierre`.

## Pantallas

- **Turno abierto** (bloque arriba en Control de cierres y en Mis cierres): «Retiro», «Ingreso» y
  «Gasto con la caja», cada uno con su ventana, y lo anotado con hora, quién y «Anular».
- **Cargar cierre:** «Lo que salió» trae los retiros y los gastos anotados, con la hora; los gastos
  piden categoría. Bloque nuevo «Lo que entró», con los ingresos. A la derecha se suma «Entró a la
  caja».
- **Detalle del cierre:** los ingresos, y para el admin lo que se anotó y no quedó.
- **Gastos:** «De caja · Mediodía 21/11» en la lista y quién lo anotó en el detalle.

## Restricciones globales

- TDD: cada test se escribe y se ve fallar antes del código. Sin mocks ni bases simuladas.
- Largo: 20 líneas por función en `.ts`, 80 por componente, 300 por archivo.
- Todo en español, con voseo en pantalla. Plata en centavos enteros.
- Solo contra `mantecatest`; sin `git push`. Lo autoriza Santiago.
- Solo tests rápidos (Santiago, 2026-11-19): los de base se escriben y no se corren; la migración se
  prueba con SQL dentro de una transacción que se deshace.

## Plan

1. Puros: esquemas y lo que va a la base; cálculo del esperado con ingresos; lo que cuenta la carga;
   editar; armar los renglones desde lo anotado.
2. Base: la migración, su reversa y los tests de base y de RLS (escritos, sin correr), probada con SQL.
3. Servidor: lecturas, escritura y acciones.
4. Pantallas: turno abierto, carga, detalle, edición y Gastos, con sus tests de fuente.
5. Ayudas y documentos (`06-cierres-de-caja.md` al día con cómo funciona hoy).
6. Cierre: puros, tipos, lint y formato; `PEDIDOS.md`.
