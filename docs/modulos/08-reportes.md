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
| Balance | `/admin/reportes/resultado` | La cuenta del dueño (pedido 163): vendiste − gastaste = te quedó, de cada $100 cuánto quedó y en qué se fue cada $100; además lo retirado de la caja, lo que se debe y lo que faltó; el aviso de lo que falta cargar; mes a mes siempre; y, abajo de todo, día por día (Santiago, 2026-11-29) |

Los reportes que se juntaron llevan a su apartado con el mismo período: `ganancia` y
`categorias` a Productos, `tipos` a Cobros y `gastos-por-periodo` a Gastos.

## Cómo funciona cada apartado

- Sin fechas elegidas, va del 1 del mes a hoy.
- La tabla principal de cada apartado se pagina; las de los otros bloques muestran las 10
  primeras y «Ver todos (N)» abre ese bloque entero (`abrir=<bloque>`).
- El período se elige con Hoy, Semana, Mes o Personalizado, como en el resto del panel. 3 meses y
  Año se sacaron: ese rango se pone en Personalizado (Santiago, 2026-11-28, pedido 152). Reportes no compara contra otro período: para comparar, se mira
  uno y después otro (Santiago, 2026-11-27, pedido 127). Donde abajo se hable de comparación,
  vale esto.

## Reglas

1. Los números salen del mismo cálculo que usa Inicio. El mismo dato no da distinto en dos
   pantallas.
2. Lo anulado no cuenta.
3. "El día" es el día calendario en Argentina.
4. Las ventas son las del mostrador y las viejas cargadas a mano: la carga a mano se sacó en el
   pedido 102.
5. Toda venta tiene sus productos, así que el total por producto y por categoría es igual al de
   Ventas por período. La fila "Sin detalle de productos (Excel de Fudo)" del pedido 84 se sacó
   en el pedido 89.
6. El resultado es ventas menos gastos. No se usa la palabra "margen".
7. Las tablas largas están paginadas.

Desde el pedido 89 las ventas se cargan al cobrar: los reportes ya no dicen hasta cuándo hay
ventas, como hacían mientras entraban por el Excel de Fudo (pedido 84).

## Casos de borde

- Período sin datos: el reporte lo dice, en vez de mostrar una tabla vacía. Lo mismo Lo que se
  dejó de cobrar, cuando el período tiene cierres o ventas pero nada sin cobrar (pedido 148).
- Cambiar el período conserva la vista (Por producto o Por categoría) y el orden de Productos
  (pedido 148). Hasta entonces, la vista Por categoría se perdía.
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
| Fijos y variables | No se separan: todos los gastos cuentan igual y el bloque se sacó del Balance, con «cuánto hay que vender para cubrir los fijos» (Santiago, 2026-11-30, pedido 193). La columna `es_fija` y la función `reporte_gastos_fijos` quedan en la base sin uso |
| Exportar | No |
| Representa | La columna de lo que es cada fila sobre el total se llama «Representa» y no «Parte», en todas las tablas de Reportes (Santiago, 2026-11-28, pedido 149) |
| Ventas por turno | El ticket promedio es una columna (pedido 149); cada turno en su color (Mediodía amarillo, Noche violeta), con Hora pico: la hora con más ventas sumando todos los días, con las mismas, la de más plata, y si no, la más temprana (pedido 151) |
| Orden de los apartados | Tres filas de dos que llenan la pantalla, de lo general a lo particular: Balance y Ventas, Cobros y Productos, Gastos y Caja y equipo (Santiago, 2026-11-28, pedido 162) |
| Caja y equipo | Sin Lo que se dejó de cobrar (Santiago, 2026-11-28, pedido 160); la función reporte_lo_que_no_se_cobro sigue en la base sin uso. Dónde no cierra en rojo lo que faltó y en naranja lo que sobró; Por turno y Por persona arriba de Cierres por día (pedido 159); personas con su inicial en color |
| Gastos | Por categoría en torta y Por proveedor en barras de colores, cada fila con su color; Sin proveedor y Sin clasificar en gris. Sin tabla Por día: lo de cada día está en el gráfico (Santiago, 2026-11-28, pedido 158) |
| Vista de Productos | Por categoría (a la izquierda, la que viene elegida) o Por producto (vista=productos) es una barra blanca a todo el ancho, con dos mitades iguales, entre las cifras y el gráfico, porque las cifras no cambian con la vista y el gráfico y la tabla sí; el período de arriba la conserva (Santiago, 2026-11-28, pedido 157). La tabla: cada forma vendida en una pastilla (el monto, al pasar el mouse), Ventas en negro, Costo en gris, Ganancia en verde y Deja en barrita verde |
| Los diez que más vendieron | Cada barra en su color: violeta, naranja, rojo, verde, azul y después sus claros (Santiago, 2026-11-28, pedido 154) |
| Cobros | Medios de pago y tipos de venta en torta, y cada fila de la tabla con el color de su tajada (Santiago, 2026-11-28, pedido 150) |
| Orden de Productos | De mayor a menor venta, sin selector: el de Ventas, Ganancia y Lo que deja (pedido 148) se sacó (Santiago, 2026-11-28, pedido 156) |

## Parte técnica

Construido el 2026-10-11 (pedido 31). Diseño en `docs/superpowers/specs/2026-10-11-reportes-design.md`.

### Decisiones al construirlo

- Caja muestra lo declarado, los días sin cierre (desde el primer cierre hasta ayer) y la
  diferencia de cada uno.
- Por producto: una fila por producto con su monto y, debajo, la cantidad de cada presentación.
  Lo no vinculado va junto en "Sin vincular", siempre al final.
- Por día si el período tiene hasta 62 días; por mes si es más largo.
- La comparación con otro período y "hasta cuándo están sincronizadas las ventas" de Fudo se
  sacaron (pedidos 127 y 89). `comparacion` sigue en `src/lib/reportes/` porque la usa Inicio.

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
| `reporte_lo_que_no_se_cobro` | Una fila por venta con descuento, precio bajado (contra el precio del menú al cobrar desde el 2026-11-28; las de antes, contra el de hoy), anulada o editada, con quién y el motivo |
| `reporte_gastos_por_proveedor` | Gastos sin anular por proveedor; sin proveedor, al final |
| `reporte_gastos_fijos` | Sin uso desde el pedido 193 |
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

### Revisión del 2026-11-28 (pedido 148)

Con la skill `revisar-modulo`, sin migración:

- **Corregido:** en Productos, cambiar el período perdía la vista Por categoría. El encabezado
  (`EscenaDeReporte`) recibe `conserva` y lo manda con el período.
- **Agregado a pedido de Santiago, y sacado en el pedido 156:** la tabla de Productos se ordenaba por Ventas, Ganancia o Lo que
  deja (`orden=ganancia|deja` en la dirección; `src/lib/reportes/orden.ts`). El gráfico de los
  diez sigue siendo el de los que más vendieron.
- **Agregado sin estar escrito,** para que se use de punta a punta (se puede pedir que se saque):
  en Caja y equipo, cada cierre de Cierres por día abre su detalle en Caja
  (`/admin/caja/cierres/<id>`), donde se ve por qué no cerró; y Lo que se dejó de cobrar, sin
  nada en el período, lo dice en vez de mostrar una tabla vacía.
- La nota de Por tipo de venta, en Cobros, hablaba de la carga a mano (sacada en el pedido 102).
- La ayuda suma el orden, la columna Deja, Sin costo, Sin medio, las ventas sin hora, cuándo
  aparece Mes a mes, el paginado de a 50 y que un cierre se abre.

Pruebas: puros de `orden`, `caja`, `noCobrado`, `ventas` y la ayuda (`ayudaDeReportes.test.ts`),
y el e2e `e2e/reportes-revision.spec.ts`.

Queda: `cierresDelPeriodo` pide los cierres en una sola respuesta, sin tandas. Con un período
personalizado de más de unos 500 días (más de 1000 cierres, contando los anulados) los más viejos
quedarían afuera sin aviso. Arreglarlo lleva un test de base con más de 1000 cierres.

### Ventas: cartel, ticket por turno y Por día (pedido 149)

Santiago, 2026-11-28, sin migración:

- El cartel del gráfico Día a día (o Mes a mes) de Ventas dice el monto y cuántas ventas hubo
  (`src/lib/reportes/cartel.ts`; la serie del período suma la cantidad). En Gastos dice solo el
  monto.
- Por turno: el ticket promedio pasó de estar debajo del nombre a ser su columna.
- La columna «Parte» se llama «Representa» en todas las tablas de Reportes.
- Por día (o Por mes): la fecha con el día de la semana debajo; el monto con una barra que lo mide
  contra el que más vendió (verde en Ventas, roja en Gastos); «Mejor día» o «Mejor mes» en verde,
  solo si vendieron más de uno; el ticket en verde con su flecha si quedó arriba del ticket del
  período; lo que no movió nada, apagado. El cálculo está en `src/lib/reportes/tablaDelPeriodo.ts`
  y la tabla en `src/components/reportes/PorPeriodo.tsx`.

Pruebas: puros de `agrupar`, `cartel`, `tablaDelPeriodo` y la ayuda; e2e
`e2e/reportes-ventas.spec.ts`.

### Cobros en torta (pedido 150)

Santiago, 2026-11-28, sin migración: Por medio de pago y Por tipo de venta van en una torta, como
la de Gastos de Inicio, en lugar de barras. Los colores son violeta, naranja, rojo, verde, azul y
violeta claro: por excepción a la regla del sistema, que distingue solo con violeta, naranja y
rojo, Santiago sumó el verde y el azul (2026-11-28) para que cada tajada se vea distinta. Efectivo va siempre en verde y Pedidos Ya siempre en rojo; los demás toman los otros colores en orden, sin repetir esos dos. Sin medio, Sin tipo, Otro y lo que pase de seis
(juntado en Otros) van en gris. En la tabla, cada fila lleva el cuadradito de su tajada y
Representa es una barrita de ese color con su número. El cálculo está en
`src/lib/reportes/torta.ts`; Gastos sigue en barras.

### Balance como lo ve el dueño (pedido 163)

Santiago, 2026-11-29, después de analizar Reportes desde el lugar del dueño: Balance contesta, a
simple vista, diez preguntas. Sin migración: todo sale de lecturas que ya existían.

| Pregunta | Lo contesta |
|---|---|
| ¿Gané o perdí, y cuánto? | La cuenta: vendiste − gastaste = te quedó (azul; rojo si es pérdida) |
| ¿Es mucho o poco para lo que vendí? | «De cada $100 que vendiste, te quedaron $X» (o «perdiste») |
| ¿En qué se me fue la plata? | Una barra con cada categoría de gasto y lo que quedó, contra lo vendido: de la que más se llevó a la que menos; de la sexta en adelante, Otros; Otros y Sin clasificar en gris, lo que quedó en verde. Si se gastó más de lo vendido, la barra se mide contra lo gastado |
| ¿Cuánta plata saqué? | Además: lo retirado de la caja en el período, por la fecha de su cierre, sin los anulados. No es un gasto y no se resta: el sistema no sabe adónde fue cada retiro |
| ¿Qué me queda por pagar? | Además: lo por pagar y los próximos pagos de los fijos que vencen hasta el fin del mes del período, el mismo cálculo que «Falta pagar este mes» de Gastos. No se resta: un gasto cuenta cuando se paga (pedido 65) |
| ¿Se me escapó plata? | Además: lo que faltó (y sobró) en la caja, de los cierres del período |
| ¿Puedo confiar en estos números? | Un aviso, solo si falta algo: turnos sin cierre, pagos vencidos sin marcar y gastos sin clasificar del período, cada uno con adónde se resuelve |
| ¿Cómo fue cada día? | Día por día (mes por mes con más de 62 días): vendiste, gastaste y retiraste; en el celular, un día sin nada dice «sin movimiento» |
| ¿Voy mejor o peor? | Mes a mes siempre: los últimos seis meses hasta el del período (el período entero si es más largo). Antes solo aparecía si el período tocaba más de un mes |
| ¿Cuánto tengo que vender para no perder? | Ya no se contesta (pedido 193) |

Se usa «Te quedó» y no «Ganancia», para no confundirlo con la ganancia de Productos (lo vendido
menos el costo de los productos), ni «margen» (`docs/producto.md`). Lo que se llevó el dueño
(el destino de cada retiro) y las comisiones de tarjetas y aplicaciones quedan sin decidir.

Código: `src/lib/reportes/cuentaDelDueno.ts` (de cada $100, en qué se fue, lo que se debe, los
avisos, la tendencia y sus textos), `diaPorDia.ts`, `balance.ts` (lo arma todo con lo leído) y
`lecturasDelBalance.ts` (con lecturas que ya existían: ventas, gastos, fijos, medios, cierres,
turnos sin cierre, lo por pagar y lo sin clasificar). Pantalla: `CuentaDelDueno.tsx` y
`DiaPorDiaDelDueno.tsx`. Caja y equipo suma la columna Retiros en Cierres por día.

## Ideas de avisos (pedido 148)

Reportes no tiene avisos propios en Inicio ni avisos que lleven a él. Ofrecidas el 2026-11-28 y
descartadas: Santiago decidió no agregar ninguna (2026-11-28). Quedan anotadas para no volver a
ofrecerlas.

1. Una persona con faltante en 3 de sus últimos 5 cierres. Suma en Caja.
2. Un producto que se vendía casi todos los días y no se vende hace 7. Suma en Menú.
3. Una persona que hizo más de la mitad de los descuentos y precios bajados del mes. Suma en
   Ventas.
4. Desde el día 20, lo vendido en el mes todavía no cubre los fijos pagados. Suma en Gastos.

Más ideas, ofrecidas el mismo día a pedido de Santiago y también descartadas:

5. Retiro de la caja de 2 veces o más el retiro más alto de los 30 días anteriores. Caja.
6. El mismo medio sobra en 4 de los últimos 7 cierres. Caja.
7. El mismo medio no cierra en 3 cierres seguidos. Caja.
8. Lo que pagó la caja en gastos en un turno, 3 veces o más lo habitual. Caja.
9. La parte del efectivo en lo cobrado de la semana, 20 puntos debajo de la de las 4 anteriores.
   Caja.
10. Ventas de ayer con plata que ningún medio de pago cubre (Sin medio). Ventas.
11. Un hueco de 2 horas sin ventas en el horario que más se vende. Ventas.
12. Un día que vendió 40 % menos que el promedio de ese día de la semana. Ventas.
13. Una persona que editó o anuló 3 veces más ventas que el resto en la semana. Ventas.
14. Un producto vendido por debajo de lo que costó en los últimos 7 días. Costos.
15. Un producto de la carta con 14 días o más sin ninguna venta desde que se creó. Menú.
16. Una categoría de gasto que en el mes va 50 % arriba de su promedio de los 3 meses
    anteriores. Gastos.

## Revisión general (pedido 243, 2026-12-21)

- La barra del Recargo se mide contra el más alto de la lista, y lo que se vendió a menos de lo que
  cuesta va en rojo.
- «Vendidos sin costo» cuenta productos, no renglones de ventas.
- «Mes a mes» dice hasta qué día llega el último mes si el período lo corta.
- El aviso de turnos sin cierre de Balance lleva al Control de cierres, con esos días.
