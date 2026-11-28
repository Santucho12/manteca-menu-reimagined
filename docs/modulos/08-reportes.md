# Reportes

Módulo 14 de `PROPUESTA.md`. Octavo paso del orden de construcción.

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo y se acordó
con Santiago el 2026-10-06. La parte técnica se escribe al construirlo.

## Para qué

Investigar: entender cómo se vende, por qué un mes fue mejor o peor, en qué se fue la plata,
dónde no cierra la caja y quién hizo qué. Inicio muestra cómo viene el mes; acá se busca el
porqué.

## Quién lo usa

Solo Admin.

## Los seis apartados (pedido 129)

Santiago, 2026-11-27: en lugar de quince reportes sueltos, seis apartados, cada uno una pantalla
con el período arriba y sus bloques debajo. Diseño y cálculos en
`docs/superpowers/specs/2026-11-27-reportes-en-seis-apartados-design.md`.

| Apartado | Ruta | Qué tiene |
|---|---|---|
| Ventas | `/admin/reportes/ventas` | Ventas, cantidad y ticket; día a día o mes a mes; por día de la semana (total y promedio por día); por hora; por turno |
| Cobros | `/admin/reportes/cobros` | Por medio de pago y por tipo de venta (pedido 90), con la parte del total |
| Productos | `/admin/reportes/productos` | Ventas, costo, ganancia y lo que deja, por producto o por categoría (`vista=categorias`); lo que no se vendió |
| Gastos | `/admin/reportes/gastos` | Gastos y cantidad; día a día o mes a mes; por categoría; por proveedor |
| Caja y equipo | `/admin/reportes/caja` | Cierres con diferencia, faltó, sobró, retiros, ingresos y gastos de la caja; dónde no cierra (por medio); cierres por día; por turno; por persona; lo que se dejó de cobrar |
| Balance | `/admin/reportes/resultado` | Balance, ventas y gastos; mes a mes; fijos y variables, con lo que hay que vender para cubrir los fijos |

Los reportes que se juntaron llevan a su apartado con el mismo período: `ganancia` y
`categorias` a Productos, `tipos` a Cobros y `gastos-por-periodo` a Gastos.

## Cómo funciona cada apartado

- Sin fechas elegidas, va del 1 del mes a hoy.
- La tabla principal de cada apartado se pagina; las de los otros bloques muestran las 10
  primeras y «Ver todos (N)» abre ese bloque entero (`abrir=<bloque>`).
- El período se elige con Hoy, Semana, Mes, 3 meses (desde el 1 de hace dos meses), Año (desde
  el 1 de enero) o Personalizado. Reportes no compara contra otro período: para comparar, se mira
  uno y después otro (Santiago, 2026-11-27, pedido 127). Donde abajo se hable de comparación,
  vale esto.

## Reglas

1. Los números salen del mismo cálculo que usa Inicio. El mismo dato no da distinto en dos
   pantallas.
2. Lo anulado no cuenta.
3. "El día" es el día calendario en Argentina.
4. Las ventas incluyen las del mostrador y las cargadas a mano (pedido 89).
5. Toda venta tiene sus productos, así que el total por producto y por categoría es igual al de
   Ventas por período. La fila "Sin detalle de productos (Excel de Fudo)" del pedido 84 se sacó
   en el pedido 89.
6. El resultado es ventas menos gastos. No se usa la palabra "margen".
7. Las tablas largas están paginadas.

Desde el pedido 89 las ventas se cargan al cobrar: los reportes ya no dicen hasta cuándo hay
ventas, como hacían mientras entraban por el Excel de Fudo (pedido 84).

## Casos de borde

- Período sin datos: el reporte lo dice, en vez de mostrar una tabla vacía.
- Período de comparación sin datos: la variación no se calcula y se muestra "sin datos para
  comparar".
- Un mes con ventas y sin gastos cargados: el reporte de resultado lo muestra solo con
  ventas, sin resultado.
- Un producto que cambió de categoría: sus ventas se cuentan en la categoría que tiene hoy.
- Un producto desactivado con ventas en el período: aparece igual.
- Un gasto cargado hoy con fecha de un mes anterior: cambia el resultado de ese mes.
- En el reporte de caja, un día sin cierre aparece marcado, y uno marcado como que no abrió
  dice "No abrió" (pedido 85). La diferencia de cada cierre se dice medio por medio, como en
  Caja: "Efectivo: faltan $5.000,00", o "Cierra" si ningún medio pasa la tolerancia.
- Un cierre con un faltante en un medio y un sobrante igual en otro tiene diferencia: no se
  compensan (pedido 85). Hasta el pedido 129 el reporte los sumaba y lo mostraba en verde.
- Una venta cargada con otra fecha que la de su cobro no tiene hora: no entra en el gráfico por
  hora, y el bloque dice cuántas son. Entra en el día de la semana y en el turno.
- Una venta pagada con dos medios suma a cada medio lo suyo y cuenta como venta en los dos.
- Las facturas surtidas no tienen producto, solo la forma de venta de su categoría: suman a esa
  categoría y, por producto, van en su fila («Facturas surtidas»). Hasta la revisión del
  2026-11-28 caían en «Sin vincular». Lo que no se vendió marca «Su categoría vendió surtidas».
- Lo que no se vendió no lista un producto creado después del período.
- Un precio bajado a mano se compara con el precio que tenía el menú al cobrar: cada renglón lo
  guarda desde el 2026-11-28 (migración `20261128160000_precio_del_menu_al_cobrar`, un disparador
  al guardar el renglón, también al editar la venta). Las ventas de antes, sin ese precio, se
  comparan con el menú de hoy.
- Una venta sin el detalle de sus productos (las viejas, cargadas sin productos) está en Ventas
  pero no en Productos: Productos avisa cuánto suma lo que le falta.
- Si algo de lo vendido no tiene costo, la cifra de Ganancia dice sobre cuánto de lo vendido se
  calcula, porque Ventas menos Costo ya no da la Ganancia.
- Lo que hay que vender para cubrir los fijos no se calcula sin ventas o sin fijos pagados, y si
  los variables llegan a las ventas dice que vender más no alcanza.

## Fuera de alcance

- Exportar o descargar un reporte.
- Comparar con otro período (pedido 127).
- Insumos contra precios del menú: las compras con detalle existen desde el pedido 118 y todavía
  hay poca historia.
- Mermas, stock y producción.
- Reportes armados a medida por el usuario.

Las ventas por hora, por día de la semana y por medio de pago, y la ganancia por producto, salieron
de esta lista: las sumó Santiago (pedidos 97 y 129).

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Qué reportes | Seis apartados: Ventas, Cobros, Productos, Gastos, Caja y equipo, y Balance (Santiago, 2026-11-27, pedido 129) |
| Comparación | No hay: se mira un período y después otro (Santiago, 2026-11-27, pedido 127) |
| Día de la semana | Con el promedio por día que vendió, no solo el total: se divide por los días de ese tipo con ventas, no por todos los del período (2026-11-28) |
| Por persona | Ventas por quien las cobró; anuladas, las suyas que se anularon; editadas, las que corrigió |
| Fijos | Lo que pagó un gasto fijo (su recurrente o el de lo por pagar que pagó) y todo lo de una categoría marcada como Gasto fijo (2026-11-28, migración `20261128140000_categorias_de_gasto_fijas`); lo demás es variable. Ninguna categoría arranca marcada: las marca el admin en Gastos, Categorías |
| Exportar | No |

## Parte técnica

Construido el 2026-10-11 (pedido 31). Diseño en `docs/superpowers/specs/2026-10-11-reportes-design.md`.

### Decisiones al construirlo

- Caja se construye antes que la sincronización con Fudo: muestra lo declarado, los días sin
  cierre (desde el primer cierre hasta ayer) y la diferencia de cada uno. No tiene comparación
  con otro período.
- "Hasta cuándo están sincronizadas las ventas" (regla 7): mientras no esté la API, se muestra
  hasta qué día hay ventas del Excel (pedido 84). Con la API, pasa a la última sincronización.
- Por producto: una fila por producto con su monto y, debajo, la cantidad de cada presentación.
  Lo no vinculado va junto en "Sin vincular", siempre al final.
- La comparación se hace sobre el total y sobre las filas que existen en los dos períodos. Los
  días o meses se comparan en el gráfico, superpuestos (el día 1 con el día 1).
- Por día si el período tiene hasta 62 días; por mes si es más largo.
- En el resultado, si el otro período no tiene gastos, gastos y resultado no se comparan.

### Base

Migración `20261011120000_reportes`: cuatro funciones `security invoker` que arrancan
cortando con `42501` si no es un admin activo (`reportes_exigir_admin`), porque Caja puede
leer sus cierres y los gastos de su cierre.

| Función | Devuelve |
|---|---|
| `reporte_ventas_por_dia(desde, hasta)` | Día, cantidad de ventas y monto, de lo cerrado y sin anular |
| `reporte_ventas_por_producto(desde, hasta)` | Producto, categoría de hoy, presentación, cantidad y monto; sin producto, la descripción del renglón |
| `reporte_ventas_por_categoria(desde, hasta)` | Categoría de hoy (o "Sin vincular"), ventas distintas y monto |
| `reporte_gastos(desde, hasta)` | Día, categoría y monto de los gastos sin anular |

El pedido 84 sumó `ventas_fudo_cargadas_hasta()` y la fila "Sin detalle" con
`reporte_ventas_sin_detalle`; el pedido 89 los sacó (migración
`20261118120100_vender_en_el_mostrador`), porque toda venta se carga al cobrar y con sus
productos.

### Código

- `src/lib/reportes/`: `periodos` (URL, período anterior, atajos), `comparacion` (variación),
  `agrupar` (día o mes, serie superpuesta), `ventas`, `gastos`, `resultado`, `caja`,
  `paginas` (de a 50), `lista` y `consultas` (con la sesión del usuario).
- `src/components/reportes/`: encabezado común, totales, tablas y gráficos de Recharts sin
  animación, con los colores del panel (skill `estetica-panel`).
- Pantallas en `/admin/reportes` y sus siete rutas.
- **Inicio va a usar lo mismo:** `ventasPorDia`, `gastosPorDia`, `totalesDeVentas`,
  `resultadoDelPeriodo` y `resultadoPorMes`, para que el mismo dato no dé distinto.

### Pruebas

- Puros: cada archivo de `src/lib/reportes/`.
- Base: `tests/reglas/reportes.base.test.ts` (lo que devuelven las funciones, lo cancelado,
  lo anulado, lo no vinculado y otro local), `tests/rls/reportes.base.test.ts` (rechazo para
  invitado, caja, encargado, desactivado y visitante) y `tests/servicios/reportes.base.test.ts`.
- En vivo: `e2e/reportes.spec.ts`, con datos de abril de 2018 que siembra
  `e2e/reportes-de-prueba.ts`.

### Los seis apartados (pedido 129)

Migración `20261127120000_reportes_en_seis_apartados` (reversa en `supabase/reversas/`), solo
funciones nuevas, todas `security invoker` con `reportes_exigir_admin()` y el local del usuario:

| Función | Devuelve |
|---|---|
| `reporte_ventas_por_momento` | Día de la semana (1 lunes), hora en Argentina (nula si se cobró otro día que el suyo), turno, ventas y monto |
| `reporte_ventas_por_medio` | Cada medio de los pagos y `sin_medio` (lo que los pagos no cubren), con ventas y monto: suma el total de Ventas |
| `reporte_ventas_por_persona` | Por quien cobró: ventas, monto, descuentos, anuladas y monto anulado; editadas, por quien editó |
| `reporte_lo_que_no_se_cobro` | Una fila por venta con descuento, precio bajado contra el menú de hoy, anulada o editada, con quién y el motivo |
| `reporte_gastos_por_proveedor` | Gastos sin anular por proveedor; sin proveedor, al final |
| `reporte_gastos_fijos` | Lo pagado por gastos fijos y lo demás, en una fila |
| `reporte_productos_sin_ventas` | Productos de la carta con precio sin ventas cerradas en el período |

Código: `src/lib/reportes/` suma `momentos`, `medios`, `personas`, `noCobrado`, `proveedores`,
`fijos`, `productos` (ventas con ganancia) y `bloques` («Ver todos» y las rutas viejas); `caja`
calcula cada cierre con `resultadoDeFila`, medio por medio. Pruebas: los puros de cada uno,
`tests/reglas/reportes-apartados.base.test.ts` (mayo de 2017) y
`tests/reglas/reportes-gastos-apartados.base.test.ts` (septiembre de 2017), con cada número
escrito a mano, y el e2e rehecho.

Revisión del 2026-11-28: migración `20261128120000_reportes_surtidas_y_productos_nuevos` (con su
reversa). Por producto, por categoría y la ganancia toman la categoría de la forma de venta cuando
el renglón no tiene producto (las surtidas); `ganancia_por_producto` suma `categoria_id`;
`reporte_productos_sin_ventas` deja afuera lo creado después del período y suma
`categoria_con_surtidas`. Pruebas en `tests/reglas/reportes-surtidas.base.test.ts` (marzo de
2016) y en el e2e (julio de 2018).
