# Inicio

Módulo 13 de `PROPUESTA.md` (Dashboard general). Noveno paso del orden de construcción.

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo y se acordó
con Santiago el 2026-10-06. La parte técnica se escribe al construirlo.

## Para qué

Que el dueño abra el sistema y en una pantalla sepa cómo viene el mes y qué tiene que
atender. Sin filtros: para investigar está Reportes.

## Quién lo usa

Solo Admin. Se diseña primero para el celular.

Caja no ve Inicio: entra directo a cargar su cierre. Un invitado ve la pantalla de espera.

## Qué muestra, de arriba hacia abajo

### 1. Lo que requiere acción

Se llama «Para atender». Aparece solo si hay algo pendiente. Cada aviso lleva a la pantalla
donde se resuelve.

| Aviso | Lleva a |
|---|---|
| Cierres con diferencia de la última semana | Control de cierres |
| Ayer no se cargó el cierre | Control de cierres |
| Personas que esperan un rol | Usuarios |
| Gastos sin clasificar | Gastos |
| Pagos vencidos o que vencen esta semana, también la deuda vencida con un proveedor (pedido 202; entre el 125 y el 202 la avisaba solo Proveedores) | Gastos (Próximos pagos) |
| Productos debajo del margen mínimo (pedido 87) | Costos |
| Descuentos de hoy de 30 % o más (pedido 102) | Ventas |
| Ventas de hoy editadas después de cobrarlas (pedido 102) | Ventas |
| Productos de hoy cobrados por debajo del precio del menú (pedido 104) | La venta, o Ventas si son varias |
| Ventas de hoy de 5 veces o más el ticket promedio de los últimos 30 días (pedido 104) | La venta, o Ventas si son varias |
| Insumos sin precio que se usan en recetas (pedido 120) | El insumo, o Materia prima en «Sin precio en recetas» |
| Insumo que subió 20 % o más en su última compra (pedido 120) | El insumo, o Materia prima |
| Insumos desactivados que siguen en recetas (pedido 120) | El insumo, o los desactivados |
| El mismo insumo 25 % o más caro con un proveedor que con otro (pedido 120) | El insumo, o Materia prima |
| Pedidos de 1 semana o más sin recibir (pedido 120; 7 días desde el 125) | El proveedor, o Proveedores si son de varios. Se sacó en el pedido 199: la compra se carga al pedirla. |
| Los cinco avisos de Proveedores (pedido 125), detallados más abajo | El gasto, la ficha del proveedor o lo que vino |
| Los seis avisos de Menú (pedido 121), detallados más abajo | El producto o la categoría, en Menú o en Costos |
| Los tres de errores de carga en las recetas (pedido 141): una cantidad 100 veces más o menos que lo habitual del insumo, una receta del producto que rinde 1 con 1 kg o más, un cambio de receta que movió el costo 30 % o más (7 días) | La receta, o Costos si son varias; suman en Costos |

El aviso de Fudo («las ventas no se sincronizan») se sacó con el pedido 89: las ventas se cargan
al cobrar.

- **La lista** (Santiago, 2026-11-21): renglones sin cajas, con el ícono de su sección en rojo; toda
  la fila es el enlace. En la tarjeta entran 4 avisos, sin barra para desplazarse.
- **Ver todos** abre una ventana con la lista entera, agrupada por sección (Caja, Gastos, Ventas de
  hoy, Usuarios, Costos, Menú, Materia prima y Proveedores), con el detalle de cada aviso, su botón y una pastilla por sección para
  filtrar.
- **El tacho** elimina un aviso por hoy, después de preguntar en la misma fila. En la ventana,
  «Eliminar todos por hoy» los saca a todos. Vale solo en ese equipo y hasta el día siguiente:
  si lo que lo causa sigue, vuelve. También vuelve si cambia su número (de 3 a 4 gastos).
- **El menú lateral** descuenta de cada sección el número de los avisos eliminados hoy (pedido
  102).

### 2. Los números del mes

Ventas, gastos, balance y ticket promedio del mes en curso, del 1 a hoy. Al pie, cada tarjeta
dice de dónde sale su número: «Cobrado del 1 a hoy», «Pagado del 1 a hoy», «Ventas menos
gastos» y «Por venta cobrada».

La variación contra los mismos días del mes anterior (con su flecha, en verde si mejoraba y en
rojo si empeoraba) se sacó de las tarjetas: Santiago pidió esa descripción en su lugar
(2026-11-19, pedido 102). El cálculo sigue en `numerosDelMes`.

Al lado de los avisos va el bloque oscuro de ventas del mes: lo vendido, los gastos y el
balance, con una barra de avance que dice qué parte de las ventas queda como balance.

### 3. Mes a mes

Un gráfico con las ventas, los gastos y el balance. Arranca con los últimos 4 meses y se
amplía a todo el año con "Ver todo el año". El mes en curso va más claro, con "en curso".

Un mes con ventas y sin gastos cargados muestra solo las ventas, sin balance.

### 4. Más vendidos

Los 5 productos que más plata dejaron en el mes, con la cantidad vendida al lado, una barra
que compara cada uno con el primero y medallas de oro, plata y bronce para los tres primeros
(pedido 102). La nota que aclaraba las ventas del Excel de
Fudo, sin productos (pedido 85), se sacó en el pedido 89: toda venta tiene sus productos.

### 5. Esta semana contra la anterior

Un gráfico acumulado: suma las ventas día a día desde hoy y los 6 días anteriores, y las
compara con los 7 días de antes, en pesos. El título dice cuánto vas arriba o abajo
("Vas $7.000 arriba") y una píldora muestra los dos totales en corto ("▲ $84 k vs $77 k";
pedido 85).

### 6. Gastos por categoría

Una torta de hasta 5 porciones (con más de 5 categorías, las 4 que más pesan en el mes y el resto junto en "Otras"), con el
porcentaje de cada una.

## Reglas

1. Los números salen del mismo cálculo que usa Reportes.
2. Lo anulado no cuenta.
3. El balance es ventas menos gastos. En pantalla se dice "balance", no "resultado" ni
   "margen" (Santiago, 2026-10-27).
4. Las ventas se cargan al cobrar (pedido 89): los números están al día. El "Ventas de Fudo
   cargadas hasta" del pedido 84 se sacó.
5. Los avisos no se guardan ni se marcan como vistos: se calculan al abrir la pantalla y
   desaparecen solos cuando se resuelve lo que los causa. El tacho solo los esconde por hoy y
   en ese equipo: se guarda en el navegador, no en la base. Guardar un aviso como resuelto sería
   el centro de avisos, que es de la segunda fase.
5. bis. Un cierre con diferencia avisa mientras sea de la última semana; se va antes si se
   corrige o se anula. No se marca como revisado: «Revisado» se sacó el 2026-10-28.
6. Las ventas de productos sin vincular (solo pudo haberlas de Fudo) cuentan en los números del
   mes y no aparecen entre los más vendidos.
7. Todo cierre tiene resultado desde que se guarda: "Esperando ventas" se sacó en el pedido 89.

## Casos de borde

- Primer día del mes: los números están en cero o casi, y la comparación es contra el día 1
  del mes anterior.
- El mes anterior no tiene ese día (el 31): se compara contra el mes anterior completo.
- Sin ventas en el mes: "Más vendidos" dice que todavía no hay ventas.
- Mes anterior sin gastos cargados: gastos y balance no muestran variación.
- Sin gastos en el mes: la torta dice que todavía no hay gastos.
- Todo al día: el bloque de avisos no aparece.

## Fuera de alcance

- Filtros y elección de fechas.
- Ventas del día en vivo, al minuto.
- Productos más rentables, mermas del mes y valor del stock.
- Avisos de stock bajo. El de margen bajo está desde que Costos entró a la primera fase
  (pedido 87).
- El centro de avisos: avisos guardados, con estado visto, resuelto o eliminado.

## Dónde se aparta de la propuesta

| Propuesta | Acá | Por qué |
|---|---|---|
| KPI de margen | Balance: ventas menos gastos | Sin costos por producto no hay margen |
| Más rentables, mermas y valor del stock | No están | Dependen de Costos, Producción y Stock |
| Alertas de stock bajo | No están | Dependen de Stock |
| Alertas de margen bajo | Están | Costos entró a la primera fase por excepción (pedido 87) |

Falta reflejarlo en `PROPUESTA.md`, con el texto que defina Santiago.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Período | El mes en curso, del 1 a hoy. La comparación contra los mismos días del mes anterior se sacó de las tarjetas (2026-11-19, pedido 102) |
| Avisos | Se eliminan por hoy con el tacho; no se guardan como resueltos (2026-11-20 y 21, pedido 102) |
| Orden | Primero lo que requiere acción, después los números |
| Más vendidos | Los 5 que más plata dejaron, con la cantidad al lado |
| Gráfico | Los últimos 4 meses, ampliable a todo el año (antes, 12 meses fijos) |

## Parte técnica

Construido el 2026-10-12 (pedido 33). Diseño en `docs/superpowers/specs/2026-10-12-inicio-design.md`.

### Decisiones al construirlo

- Más vendidos: cada producto con su monto y la cantidad por presentación ("3 Unidad · 2
  Docena"), porque las cantidades de distintas presentaciones no se suman.
- "Ayer no se cargó el cierre" sale todos los días; no se avisa si el local todavía no cargó
  ningún cierre.
- Cada aviso lleva la fecha del caso más viejo: el control de cierres y la lista de gastos
  muestran por defecto solo el mes en curso.

### Avisos

| Aviso | Cuenta | Lleva a |
|---|---|---|
| Cierres con diferencia de la última semana | Cierres no anulados de los últimos 7 días cuyo resultado contra las ventas es `con_diferencia` | `/admin/caja/control?estado=con_diferencia&desde=…` |
| Turnos sin cierre | Turnos con ventas y sin cierre de los últimos 60 días. Si es solo el de ayer, dice «Ayer no se cargó el cierre»; si no, desde qué día (pedido 243: antes miraba solo ayer) | `/admin/caja/control` en esos días |
| Personas esperando un rol | `contarPendientes` | `/admin/usuarios?estado=pendientes` |
| Gastos sin clasificar | Gastos sin anular de la categoría de sistema | `/admin/gastos` (Para clasificar, de cualquier mes; pedido 58) |
| Pagos vencidos o que vencen esta semana | Lo mismo que lista Próximos pagos: vencido antes de hoy, o de hoy a 6 días; un fijo con su por pagar ya generado cuenta una vez (pedido 85). Suma en Gastos en el menú lateral, junto con lo sin clasificar (pedido 201) | `/admin/gastos`, con `?pagar=` si es uno solo |
| Errores de carga en las recetas | `casosDeRecetas`: mediana del insumo en las otras recetas (al menos 2), rinde 1 sin tamaño ni categoría por peso con 1 kg o más en g y ml, y `recetas.cambio_de_costo_porcentaje` que anota `recetas_guardar` (pedido 141) | `/admin/costos/productos/<id>` o `/admin/costos` |
| Productos debajo del margen mínimo | Productos con alguna presentación cuya ganancia, sobre su precio, queda debajo del margen mínimo de Costos; sin costo calculado no cuenta (pedido 87) | `/admin/costos` |
| Descuentos grandes | Ventas de hoy sin anular con un descuento del 30 % o más de lo que sumaban (pedido 102) | `/admin/ventas` |
| Ventas editadas | Ventas de hoy sin anular marcadas como editadas (pedido 102) | `/admin/ventas` |
| Precios bajados a mano | Renglones de las ventas de hoy sin anular, con el precio cambiado a mano y más bajo que el que tiene hoy el menú para ese producto en esa forma; los cambiados para arriba (Pedidos Ya) no cuentan, y lo que ya no está en el menú no se compara (pedido 104) | La venta si es una sola; si no, `/admin/ventas` |
| Ventas fuera de lo normal | Ventas de hoy sin anular de 5 veces o más el ticket promedio de los 30 días anteriores (`reporte_ventas_por_dia`, el cálculo de Reportes); con menos de 20 ventas en esos días no avisa (pedido 104) | La venta si es una sola; si no, `/admin/ventas` |

### Avisos de Proveedores (pedido 125)

Uno por tipo; con un solo caso lo nombra. Todos van en el grupo Proveedores de «Ver todos» y
suman en Proveedores en el menú lateral, aunque lleven a Gastos: el grupo y el ícono salen de la
sección del aviso (`seccionDelAviso`).

| Aviso | Cuenta |
|---|---|
| ¿Cargado dos veces? | Dos gastos sin anular y no fijos, del mismo proveedor y monto, el mismo día o con 1 de diferencia; el más nuevo, de los últimos 7 días. Los anotados en la misma operación (Pagar deuda) no cuentan. Lleva a Gastos en el mes de esos pagos (pedido 243) |
| Deuda vencida | Lo anotado a un proveedor, vencido y sin un pago vigente: uno por proveedor |
| Llegó de menos | Pedidos recibidos en los últimos 7 días con algún artículo que llegó menos de lo pedido (o no llegó). Los 7 días corren desde que llegó, y con la nota de crédito cargada no avisa (pedido 243) |
| Saldo a favor | Lo que queda de las notas de crédito de cada proveedor, hasta que se usa (pedidos 197 y 241) |
| Pago fuera de lo normal | Gastos no fijos de los últimos 7 días de 4 veces o más la mediana de lo pagado a ese proveedor en los 90 días anteriores, con al menos 4 pagos |
| Compras sin detalle | Gastos de Mercadería de los últimos 30 días sin lo que vino, de proveedores activos con algo activo en «Qué le comprás» (sin eso no se puede cargar) . Se sacó en el pedido 199: Gastos ya no carga mercadería. |

La deuda vencida con un proveedor se avisa acá y también en el aviso de pagos de Gastos, que cuenta
todo lo vencido (Santiago, 2026-11-30, pedido 202). Próximos pagos, en la pantalla de Gastos, no
cambia. Los arman `casosDeProveedores` (reglas, con los números como constantes) y
`avisosDeProveedores` (textos) con lo que lee `lecturasDeProveedores`. El pedido sin recibir, que
salía de Materia prima, se sacó en el pedido 199.

### Avisos de Menú (pedido 121)

Uno por tipo; con un solo caso lo nombra. Cada uno suma sus casos en el menú lateral de la
sección donde se resuelve.

| Aviso | Cuenta | Suma en |
|---|---|---|
| Sin receta | Productos activos con alguna forma sin receta, como el filtro «Sin receta» de Costos | Costos |
| Más vendido que deja poco | De los 5 que más plata dejaron en el mes, los que en alguna forma dejan menos que el margen objetivo. No repite los que ya tienen una forma debajo del mínimo, que tienen su aviso | Costos |
| Forma sin medida | Formas de venta que se venden (tienen precio), con receta y sin decir cuánto traen. Una por forma | Menú |
| Sin precio | Productos de la carta (visibles, en categoría visible) sin **ningún** precio. No por forma: un café puede no venir en tamaño grande | Menú |
| Precio mal tipeado | Precios 4 veces o más por encima o por debajo de la mediana de su forma en la categoría, con al menos 4 precios. Con 2,5 veces avisaba la Baguette, que está bien | Menú |
| Categoría vacía | Categorías visibles sin ningún producto visible | Menú |

Los arman `casosDeMenu` (reglas, con los números como constantes) y `avisosDeMenu` (textos),
con lo que lee `lecturasDeMenu`: el cálculo de Costos, los más vendidos de Reportes y lo visible
de la carta, con la sesión del admin y sin funciones nuevas en la base. Inicio y el menú lateral
comparten `casosDelCatalogo`.

### Avisos de Materia prima (pedido 120)

Uno por tipo; con un solo caso lo nombra. Van al final de la lista. Suman en el menú lateral, en
Materia prima o en Proveedores, cuántos **casos** tienen (un aviso de 3 insumos suma 3), y el de
Costos suma sus productos (Santiago, 2026-11-26: «todos estos se deben ver en la sidebar»). La
barra lo calcula con lo mismo que Inicio: suma los avisos de cada sección (`numeroDeLasSecciones`), y
desde el pedido 243 esos números se cargan aparte, así la pantalla no los espera (`NumerosDelMenu`). «En recetas» es una receta activa de un producto activo.

| Aviso | Cuenta |
|---|---|
| Sin precio | Insumos activos, en recetas, sin costo (`costo_de_insumos`) |
| Suba | Insumos activos cuya última compra es de hoy o de los 6 días anteriores y sale 20 % o más por unidad de uso que la compra anterior, de cualquier proveedor |
| Desactivado en uso | Insumos desactivados que siguen en recetas |
| Más caro con un proveedor | Insumos activos con 25 % o más entre dos proveedores **en envases del mismo tamaño** (lo que trae la forma de compra): de cada uno, su mejor precio de ese tamaño (lo último pagado o, si no hay, la referencia), sin los de más de 60 días ni lo desactivado. Con varios tamaños vale la mayor diferencia. No compara tamaños distintos porque el grande casi siempre sale menos por kilo y el aviso quedaba para siempre (Santiago, 2026-11-26) |
| Pedido sin recibir | Pedidos sin anular armados hace 7 días o más |

Santiago pidió los umbrales más altos que los propuestos (2026-11-26). Son constantes de
`casosDeMateriaPrima`. Los arman `casosDeMateriaPrima` (reglas) y `avisosDeMateriaPrima`
(textos) con lo que lee `lecturasDeMateriaPrima`, con la sesión y por tandas de 1.000, sin
funciones nuevas en la base. De las compras lee las de los últimos dos años.

Los avisos de descuentos y editadas los cuenta `ventasParaAvisar`: «hoy» va de las 03:00 UTC de
hoy a las de mañana, el día en Argentina. Los del pedido 104 los leen `lecturasDeVentas`
(`avisosNuevosDeVentas`) y los arman `preciosBajados` y `fueraDeLoNormal`. El precio del menú sale
de `catalogo_para_vender()`, que se lee solo si hoy hubo precios cambiados: la venta no guarda el
precio del menú de ese momento, así que un precio del menú cambiado en el día compara contra el
nuevo. El número de Ventas del menú lateral suma estos dos avisos.

### Para atender, la lista y «Ver todos» (pedido 102)

- `avisosALaVista`: los 5 de la tarjeta, los eliminados de hoy (`Descartados`, con el día, los
  textos y lo que resta cada sección del menú lateral) y `sinDescartados`.
- `useDescartados`: los guarda en `localStorage` (`manteca.avisosDescartados.v2`) y avisa al menú
  lateral con un evento. Si el navegador no deja guardar, el aviso vuelve al recargar.
- `gruposDeAvisos`: la ventana agrupada por sección, en el orden Caja, Gastos, Ventas de hoy,
  Usuarios, Costos, Menú, Materia prima, Proveedores y Otros.
- Componentes: `Avisos`, `FilaDeAviso` (el tacho con su pregunta), `VerTodosLosAvisos` y
  `VentanaDeAvisos` (las pastillas por sección y «Eliminar todos por hoy»).

### Código

- `src/lib/inicio/`: `avisos` (la lista de avisos, pura), `meses` (mes en curso, últimos 12
  meses, más vendidos), `numeros` (los cuatro números con su variación) y `consultas`
  (`datosDeAvisos` y `datosDelInicio`, con la sesión del admin).
- Usa el cálculo de Reportes: `datosDelResultado`, `ventasPorProducto`, `periodoAnterior`,
  `resultadoPorMes`, `productosDelReporte` y `comparacionDelResultado`. Sin migración.
- `src/components/inicio/`: `InicioAdmin`, `Avisos`, `BloqueDelMes`, `TarjetasDelMes`,
  `MesAMes`, `MasVendidos`, `SemanaContraSemana` y `GastosEnTorta`, con
  `EncabezadoDeTarjeta` compartido; reusa `GraficoPorMes` de Reportes. El cartel de los
  gráficos está en `src/components/reportes/estiloDelTooltip.ts`.

### Ayer y vencimientos (pedido 50, 2026-10-27)

- Desde el pedido 85, el aviso "Ayer no se cargó el cierre" sale aunque ayer no haya ventas
  cargadas. No sale si el admin marcó ayer
  como "No abrió" en el control.
- El aviso de pagos sale de Próximos pagos (pedido 85): cuenta lo vencido y lo de la semana.
- Se probó una franja "Ayer" arriba de todo y una tarjeta "Vencen esta semana", y Santiago
  las sacó de la pantalla (2026-10-27). `ayer.ts` y `vencimientos.ts` se borraron en el
  pedido 85; el cálculo de pagos está en `src/lib/inicio/pagos.ts`.

### Pruebas

- Puros: `src/lib/inicio/*.test.ts`.
- Base: `tests/servicios/inicio.base.test.ts` (cada aviso cuenta lo que tiene que contar y no
  lo revisado ni lo anulado; ayer con y sin cierre; los datos del mes).
- En vivo: `e2e/inicio-admin.spec.ts` (el aviso y su enlace, los números, los más vendidos y
  las capturas) y `e2e/acceso.spec.ts` (Caja y el invitado siguen igual).

## Ideas de avisos (pedido 126)

Ofrecidas el 2026-11-26 en la revisión del módulo, sin elegir todavía:

1. Un mes con los gastos pagados por encima de lo vendido, desde el día 10.
2. Las ventas de la semana 30 % por debajo de la anterior.
3. Un tipo de venta (Pedidos Ya, Cheaf) que cayó 40 % contra la semana anterior.
4. Un gasto de 4 veces o más lo habitual de su categoría (los de proveedores ya tienen el suyo).
