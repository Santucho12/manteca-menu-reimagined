# Verificación funcional del panel

Con la skill `verificacion-funcional`, contra `mantecatest` (la base de esta computadora,
`CLAUDE.local.md`). Detecta y no arregla: cada hallazgo trae su reproducción y el fix va
como propuesta. Empezada el 2026-11-19 por pedido de Santiago («hacelo con todos los
módulos»), en orden de riesgo: primero donde se mueve plata.

## Módulos

| Módulo | Estado | Pasadas | Hallazgos |
|---|---|---|---|
| Vender en el mostrador | ✅ verificado 2026-11-19 | 6 (cerró en la 6) | 1, 2 |
| Cierres de caja | ✅ verificado 2026-11-19 | 6 (cerró en la 6) | 3, 4, 5 |
| Ventas — lista y carga a mano | ✅ verificado 2026-11-19 | 6 (cerró en la 6) | 6 |
| Gastos | ✅ verificado 2026-11-19 | 6 (cerró en la 6) | 7 |
| Compras | ✅ verificado 2026-11-19 | 6 (cerró en la 6) | 5, 7, 8 |
| Costos | ⏳ segunda vuelta 2026-11-28: 30 a 33 arreglados en el pedido 147; falta `npm run verificar` y el e2e | 12 | 9, 30 a 33 |
| Materia prima | ✅ verificado 2026-11-19 | 6 (cerró en la 6) | 9 (de Costos) |
| Inicio | ✅ verificado 2026-11-19 | 6 (cerró en la 6) | 10 |
| Reportes | ⏳ reabierto 2026-11-26 (segunda vuelta): 6 lentes corridas y arreglado en el pedido 123; falta correr `e2e/verificacion-reportes.spec.ts` | 12 | 11 a 29 |
| Auditoría | ✅ verificado 2026-11-19 — **sin hallazgos** | 6 | — |
| Proveedores | ✅ verificado 2026-11-19 — **sin hallazgos** | 6 | — |
| Menú | ✅ verificado 2026-11-19 — **sin hallazgos** | 6 | — |
| Usuarios y permisos | ✅ verificado 2026-11-19 — **sin hallazgos** | 6 | — |

## Registro de criterios

| Criterio | Cómo lo resuelve | Visto en | Estado |
|---|---|---|---|
| Qué es «una venta» para sumar | `estado = 'cerrada'` y no anulada | Reportes (por día, producto, tipo), Ganancia por producto, `ventas_totales`, `cierres_con_resultado` | — |
| Qué es «el día» de una venta del mostrador | `caja_estado_del_turno(now()).fecha`, no la fecha del navegador | `ventas_guardar_mostrador` | — |
| Qué venta suma a lo esperado de la caja | `en_la_caja`; el mostrador la marca siempre | `ventas_guardar_mostrador`, cierres | ver #2 |
| Qué ventas espera cada cierre | las de su día y su turno, cerradas, sin anular, por medio | `cierres_con_resultado` | — |
| Qué turno toma un cierre | el de la fecha pedida en la dirección; uno anterior a hoy, la noche | `cierreACargar` | ver #4 |
| Precio que se cobra | el del menú, leído en la base: propio del producto o el de la categoría | `ventas_renglones_del_mostrador`, Costos (`precioDe`) | — |
| Qué formas mira una categoría mixta | las que vende el producto, y la receta recuerda en qué rinde | `costos_de_productos_del_local` (pedido 147) | ✅ #32 |
| Qué formas mira una categoría mixta | las que vende el producto | `recetaPorTamano`, `rindeEnGramos` en la receta | — |
| Qué formas mira una categoría mixta | las de la categoría | avisos de recetas de Inicio (`lecturasDeRecetas`) | — |
| Costo de un insumo | la última compra recibida y sin anular; sin compras, la referencia más nueva | `costo_de_insumos`, igual en Costos, la receta y lo vendido | — |

## Hallazgos

- [x] **1 · 🔵 La definición dice que en el mostrador el tipo de venta es siempre Local, y
  la pantalla deja elegirlo.** `docs/modulos/05-ventas.md`, regla 5 del mostrador, contra
  `src/app/admin/(panel)/vender/ElegirTipo.tsx` y `ventas_tipo_del_mostrador`, que acepta el
  tipo que manda la pantalla. Se eligió así en el pedido 90.
  repro: abrir `/admin/vender` con más de un tipo activo: aparece «Tipo de venta».
  Documentación · fix propuesto: actualizar la regla 5 («viene Local y se puede cambiar»).
  **Arreglado el 2026-11-19: la regla 5 de `docs/modulos/05-ventas.md` dice que el tipo viene Local y se puede cambiar.**
- [x] **2 · 🟡 Una venta del mostrador con otro tipo (por ejemplo PedidosYa) igual cuenta
  como cobrada en la caja.** `ventas_guardar_mostrador` guarda siempre `en_la_caja = true`.
  Si un pedido de PedidosYa se pagó por la aplicación, la plata no entró a la caja y el
  cierre lo esperaría igual.
  repro: el código de la función (`insert ... en_la_caja ... values (..., true, ...)`).
  **Criterio del usuario**, sin decidir: (a) está bien, porque en el mostrador todo se cobra
  en la caja; (b) el mostrador pregunta si se cobró en la caja cuando el tipo no es Local;
  (c) cada tipo dice si se cobra en la caja.

- [x] **3 · 🔵 Un test de la base quedó viejo y deja la suite en rojo.**
  `tests/reglas/cierre-por-tipo.base.test.ts:203` («un tipo que no se controla no se anota»)
  usa Encargo, que desde `20261119150000_todos_los_tipos_se_controlan` se controla: ya no da
  `PC311`. La regla anda; el test no.
  repro: `npx vitest run tests/reglas/cierre-por-tipo.base.test.ts` (rojo).
  Test · fix propuesto: probar el rechazo con Local, el único tipo que no se controla.
  **Arreglado el 2026-11-19: el test prueba el rechazo con Local; `tests/reglas/cierre-por-tipo.base.test.ts` en verde (13).**
- [x] **4 · 🟠 Al cargar un cierre atrasado cambiando la fecha en el formulario, el turno no
  la sigue: queda el turno de hoy.** `src/app/admin/(panel)/caja/page.tsx:35` elige el turno
  (y el fondo sugerido) con `cierreACargar` según la fecha de la dirección; para un día
  anterior, la noche. El campo Fecha cambia la fecha en el cliente sin volver a pedir el
  turno ni el fondo, así que un cierre de ayer cargado a la mañana queda como Mediodía.
  repro: `e2e/caja.spec.ts:78` y `e2e/caja.spec.ts:140` en computadora (rojo): el cierre del
  día sembrado queda «Mediodía» y, con las ventas en la noche, muestra «Sobran $15.000,00»
  en vez de «Cierra».
  Bug · fix propuesto: al cambiar la fecha, navegar a `?fecha=` (como ya hace
  `ElegirTurno` con el turno) para que el servidor elija turno y fondo.
  **Arreglado el 2026-11-19 (`063179d`): cambiar la fecha va a `?fecha=` (`destinoDeLaFecha`, con test puro) y el formulario se rearma con la fecha y el turno (`key`); `e2e/caja.spec.ts` en verde (16) y las otras 4 pruebas en vivo de cierres (25).**
- [x] **5 · 🟠 Anular un cierre deja viva la compra armada sobre su gasto de caja.** Al anular
  el cierre, su gasto se anula (`manteca.anulando_cierre`), pero la compra que se armó con
  «Es una compra» sigue recibida y el insumo sigue tomando su precio.
  repro: `tests/verificacion/cierre-anulado-con-compra.base.test.ts` → `it.skip('#5 · …')`
  (rojo sin el skip: la compra queda `anulado = false`).
  **Criterio del usuario**, sin decidir: (a) anular el cierre anula también la compra;
  (b) la compra queda y pasa a «sin pago», con aviso; (c) no se anula un cierre con un gasto
  pasado a compra sin anular antes la compra.

  **Arreglado el 2026-11-19 (`4371870`), con la opción (a), por decisión de Claude («lo que creas mejor»): si el gasto de una compra se anula por su cierre (al anularlo o editarlo), la compra se anula con él (`anular_compra_del_gasto`). La prueba quedó sin skip y en verde.**
- [x] **6 · 🟡 Una prueba en vivo depende de un dato que no siembra y lo borra.**
  `e2e/ventas-canales.spec.ts:69` toca «Borrar Cheaf» suponiendo que Cheaf tiene ventas y
  que entonces pide desactivarlo. En una base donde Cheaf no tiene ventas (mantecatest), lo
  borra de verdad: el 2026-11-19 se borró el Cheaf de Manteca y hubo que volver a crearlo,
  porque otros tests lo buscan por nombre (`idDeCanal('Cheaf')`).
  repro: correr `e2e/ventas-canales.spec.ts` en una base sin ventas de Cheaf (rojo en la
  línea 80, y Cheaf desaparece).
  Test · fix propuesto: que la prueba siembre su propio tipo con una venta y borre ese.

  **Arreglado el 2026-11-19: la prueba siembra un tipo propio con una venta y borra ese; 9 en verde y Cheaf intacto.**
- [x] **7 · 🟠 Desde Gastos se anula el gasto de una compra y la compra sigue viva.**
  `reglas_de_gastos` no mira `compra_id`: el gasto pagado que generó una compra se anula
  (o se le cambia el monto) suelto, y la compra queda «Pagada», recibida, y el insumo sigue
  tomando su precio. Igual con «No se paga» sobre lo por pagar de una compra.
  repro: `tests/verificacion/gasto-de-compra-anulado.base.test.ts` → `it.skip('#7 · …')`
  (rojo sin el skip: el gasto se anula y la compra queda `anulado = false`).
  Bug · fix propuesto: el gasto y lo por pagar de una compra no se anulan ni cambian el
  monto sueltos (un código nuevo, «anulá la compra»); o anularlos anula la compra.

  **Arreglado el 2026-11-19 (`4371870`): el gasto y lo por pagar de una compra no se anulan ni cambian el monto sueltos (`PG212`, «Es el gasto de una compra: anulá la compra desde Compras.»); `compras_anular` los anula. Prueba sin skip y en verde, con el mensaje.**
- [x] **8 · 🔵 Un pedido anulado aparece arriba de la lista, con los pedidos por recibir.**
  `src/lib/compras/consultas.ts` ordena por `estado` y la anulación no es un estado: en
  «Todas», un pedido anulado queda junto a los que esperan recibirse.
  repro: armar un pedido, anularlo y abrir `/admin/compras`: queda primero, «Anulada».
  Mejora · fix propuesto: ordenar primero los pedidos sin anular.

  **Arreglado el 2026-11-19: lo anulado va al final; `tests/verificacion/compras-orden.base.test.ts` (rojo antes, verde después).**
- [x] **9 · 🟠 Una receta con un insumo desactivado lo muestra vacío y no se puede volver a
  guardar.** `src/lib/costos/receta.ts` (`insumosParaReceta`) ofrece solo los insumos
  activos y `FormularioDeReceta` arma el desplegable con esa lista: el renglón del insumo
  desactivado queda en «Elegí un insumo», sin marca, y al guardar pide elegir uno. La regla 2
  de `docs/modulos/10-materia-prima.md` dice que las recetas que ya lo tenían lo siguen
  usando y lo muestran marcado. La base sí lo acepta (`recetas_guardar` deja seguir un
  insumo desactivado que ya estaba).
  repro: `e2e/verificacion-receta-con-insumo-desactivado.spec.ts` →
  `test.skip('#9 · …')` (rojo sin el skip: el desplegable vale `""` en vez del insumo).
  Bug · fix propuesto: sumar a las opciones los insumos que ya están en la receta, con
  «(desactivado)» en el texto.

  **Arreglado el 2026-11-19 (`ed01548`): la receta suma el insumo desactivado que ya tenía, con «(desactivado)» y el aviso «Desactivado en Materia prima»; la prueba en vivo quedó sin skip y en verde, y se puede volver a guardar.**
- [x] **10 · 🟡 Dos pruebas en vivo de Inicio dependen de un historial de ventas que no
  siembran.** `e2e/inicio-admin.spec.ts:295` espera 12 barras (4 meses × 3 series) y
  `e2e/inicio-montos.spec.ts:6` espera la variación contra el mes anterior. En una base sin
  meses anteriores en el local (mantecatest: las ventas inventadas están en el Local de
  ejemplo) dan 6 barras y ninguna variación. La pantalla está bien: un mes en cero no tiene
  barra y sin mes anterior no hay variación.
  repro: correr esas dos pruebas en mantecatest (rojo: «Expected 12, Received 6» y la
  variación sin encontrar).
  Test · fix propuesto: que cada prueba siembre los meses que necesita, o que corra con la
  sesión del Local de ejemplo.

  **Arreglado en parte el 2026-11-19: las dos pruebas siembran sus meses (`tests/historial-de-prueba.ts`); el mes a mes pasa. La de las tarjetas sigue en rojo por otra causa: el rediseño de estética sacó de las tarjetas la variación contra el mes anterior, y esa prueba la tiene que poner al día el rediseño.**
### Reportes · segunda vuelta (2026-11-26)

Pedido de Santiago: «revisá por completo el módulo de reportes, apartado por apartado».
Se miró cada uno de los 9 reportes en computadora (1440 px) y en celular (390 px) con los
datos del Local de ejemplo (un año de ventas, gastos y cierres), y los números contra SQL.

- [x] **11 · 🟠 Comparar con un período de otro largo: los números y el gráfico hablan de
  cosas distintas.** El ejemplo de Santiago: la semana del 20 al 26/11 contra el 05/08 al
  26/10. La tarjeta compara $1.359.300 contra los 83 días ($125.420.800: «-98,9 %», «Antes:
  5453»), pero la línea punteada dibuja solo los 7 primeros días de la comparación (del 05 al
  11/08, $9.571.800). Al revés (83 días contra 7) el gráfico pasa a meses, la comparación
  queda en un solo punto y no se ve, y da «+9126,9 %». Mismo problema en Gastos por período,
  y en los porcentajes de Productos, Categorías, Tipos, Gastos y Balance.
  Causa: `src/lib/reportes/agrupar.ts` (`serieSuperpuesta`) recorta la comparación al largo
  del período y toma la escala solo del período (`escalaDe`); las tarjetas suman la
  comparación entera; `src/lib/reportes/periodos.ts` (`elegida`) acepta cualquier largo.
  repro: `src/lib/reportes/verificacion-reportes.test.ts` → `it.skip('#R1 · …')` (los dos,
  rojo sin el skip: «expected 700000 to be 8300000» y «expected 1 to be greater than 1»).
  **Criterio de Santiago**, sin decidir: (a) la comparación elegida tiene siempre el largo del
  período (se elige solo desde cuándo); (b) se deja elegir cualquier largo, pero las tarjetas
  comparan el promedio por día y el gráfico avisa que los largos no coinciden; (c) se deja
  como está y se avisa arriba «Los períodos tienen largos distintos».
  **Arreglado el 2026-11-26 (pedido 123): la comparación elegida tiene el largo del período y se elige solo desde cuándo (`elegida`, `ultimoDesdeDeLaComparacion`); `verificacion-reportes.test.ts` sin skip y en verde.**
- [x] **12 · 🟠 En el celular, Ventas por producto y Ventas por tipo de venta muestran el id
  en lugar del nombre.** Cada tarjeta dice «f9f9c178-fdda-47f7-…» donde tendría que decir
  «Medialuna» o «Local».
  Causa: `src/components/reportes/Tablas.tsx` (`TablaComparada`, la tarjeta):
  `titulo={typeof f.nombre === 'string' ? f.nombre : f.clave}`; Productos y Tipos mandan el
  nombre armado (con el detalle o la parte del total), no un texto.
  repro: `e2e/verificacion-reportes.spec.ts` → `test.skip('#R2 · …')` (celular). Se vio con
  Playwright a 390 px en el Local de ejemplo: las 36 filas de productos y las 3 de tipos con
  su id. La prueba en vivo no se corrió (Santiago no pidió correr el e2e).
  Bug · fix propuesto: que la fila traiga también el nombre como texto para la tarjeta.
  **Arreglado el 2026-11-26 (pedido 123): `FilaComparada` lleva `texto` para la tarjeta; la prueba en vivo quedó sin skip (sin correr) y se vio a 390 px en el 3210.**
- [x] **13 · 🟠 Caja con un período largo: el gráfico de diferencias crece sin límite.** Una
  barra de 24 px por cierre: en un año (727 cierres) la pantalla mide 20.665 px y el gráfico
  solo ocupa más de 17.000. En un mes ya son 41 barras, casi todas en cero, y una sola
  diferencia grande aplasta el resto. Cada fecha sale dos veces (mediodía y noche) sin decir
  cuál es cuál.
  Causa: `src/app/admin/(panel)/reportes/caja/page.tsx` (`Diferencias`,
  `limite={diferencias.length}`).
  repro: abrir `/admin/reportes/caja?desde=2025-11-27&hasta=2026-11-26` con el Local de
  ejemplo y medir `document.body.scrollHeight` (20.665).
  Mejora · fix propuesto, a decidir: solo los cierres con diferencia, o una barra por día
  (o por mes en un período largo), con el turno en la etiqueta.
  **Arreglado el 2026-11-26 (pedido 123): solo los cierres con diferencia, con fecha y turno (`diferenciasDelGrafico`, con su test).**
- [x] **14 · 🟡 Ganancia por producto: «Vendidos» suma docenas, medias docenas y unidades
  como si fueran lo mismo.** Medialuna dice 243 vendidos: son 82 docenas, 78 medias docenas y
  83 unidades (1535 medialunas). Causa: `ganancia_por_producto` hace `sum(r.cantidad)` sin
  mirar la presentación.
  repro: comparar la fila de Medialuna en `/admin/reportes/ganancia` con su detalle en
  `/admin/reportes/productos` (noviembre, Local de ejemplo).
  **Criterio**: (a) contar formas de venta y decirlo («243 ventas de Medialuna»); (b) pasar a
  unidades con la medida del menú (pedido 112); (c) abrir la fila por forma de venta.
  **Arreglado el 2026-11-26 (pedido 123): se sacó «Vendidos» de Ganancia; la nota manda a Ventas por producto, que lo abre por forma de venta.**
- [x] **15 · 🟡 El punto de color de cada tarjeta no dice si subió o bajó.** «Ventas» lleva
  punto verde con «-$10.584.900 (-27,7 %)», y «Gastos» punto rojo aunque bajen. La tabla sí
  pinta verde o rojo según mejore o empeore (`ChipDeVariacion`).
  Causa: `src/components/bento/Cifra.tsx` usa el color del tono de la tarjeta.
  repro: `/admin/reportes/ventas` en noviembre, Local de ejemplo (captura).
  Mejora · fix propuesto: el punto con el criterio de `ChipDeVariacion` (en gastos, al revés).
  **Arreglado el 2026-11-26 (pedido 123): `tonoDeVariacion` (con test) pinta el punto en todas las tarjetas de los reportes.**
- [x] **16 · 🟡 Caja: un día sin ventas y sin cierre no aparece.** En noviembre faltan el 22,
  el 24, el 25 y el 26 (el 19 sí sale, porque se marcó «No abrió»). No se ve que nadie dijo
  si abrió. Causa: `cierres_turnos_pendientes` saca los turnos pendientes solo de las ventas.
  repro: `/admin/reportes/caja` en noviembre, Local de ejemplo.
  **Criterio**: (a) está bien, sin ventas no hay nada que cerrar; (b) sale «Sin ventas ni
  cierre» para que se marque «No abrió».
  **Descartado el 2026-11-26: sin ventas no hay turno que cerrar; el día se marca «No abrió» desde Caja.**
- [x] **17 · 🟡 Caja: «Diferencia sumada» por empleado compensa faltantes con sobrantes.**
  Ejemplo Caja suma «Faltan $2.100» en noviembre: son $5.500 faltantes y $3.400 sobrantes.
  Un empleado con faltantes y sobrantes grandes queda parejo.
  Causa: `src/lib/reportes/caja.ts` (`resumenPorEmpleado`).
  **Criterio**: (a) así; (b) faltantes y sobrantes por separado; (c) cuántos cierres con
  diferencia.
  **Arreglado el 2026-11-26 (pedido 123): columnas «Faltó» y «Sobró» (`resumenPorEmpleado`, con su test).**
- [x] **18 · 🟡 Ventas por categoría: la columna «Ventas» suma 2047 y el período tiene 1202
  ventas.** Una venta con una factura y un café cuenta en las dos categorías. El número está
  bien, pero no se entiende. Causa: `reporte_ventas_por_categoria` cuenta ventas por categoría.
  Mejora · fix propuesto: llamar a la columna «Ventas con esta categoría», o mostrar unidades.
  **Arreglado el 2026-11-26 (pedido 123): la columna dice «Ventas que la incluyen».**
- [x] **19 · 🟡 Una comparación que cae antes de que hubiera datos da porcentajes absurdos.**
  El último año contra el anterior da «+5632,9 %» y «Antes: 409»: la comparación tiene datos
  solo desde el 21/11/2025. Solo dice «Sin datos para comparar» si el otro período está vacío
  del todo. Causa: `src/lib/reportes/comparacion.ts` (`variacion`) y las páginas, que pasan
  `null` solo con cero filas.
  **Criterio**: (a) así; (b) avisar «La comparación tiene datos desde el …».
  **Descartado el 2026-11-26: el número es cierto; con la comparación del mismo largo, el caso queda solo para el primer año.**
- [x] **20 · 🔵 «Día a día» cuando el gráfico va por mes.** Un período de más de 62 días
  agrupa por mes, y el bloque sigue diciendo «Día a día». La tabla sí cambia a «Por mes».
  Causa: `ventas/page.tsx` y `gastos-por-periodo/page.tsx`, título fijo.
  **Arreglado el 2026-11-26 (pedido 123): `tituloDelGrafico` (con test).**
- [x] **21 · 🔵 La tabla «Por día» se saltea los días sin ventas o sin gastos.** El gráfico
  los dibuja en $0 y la tabla no los lista (en noviembre faltan el 19, el 22, el 24, el 25 y
  el 26). Causa: `agrupar` y `paginaDe` usan solo los días con datos.
  **Arreglado el 2026-11-26 (pedido 123): `completarPeriodo` (con test) llena hasta hoy los días o meses en cero; el ticket de un día sin ventas dice «—».**
- [x] **22 · 🟡 (de Cierres) Un gasto de caja más grande que lo que hay en la caja da una
  diferencia imposible.** El cierre de la noche del 21/11 del Local de ejemplo declara
  $62.800 y dice «Sobran $2.475.000»: tiene un gasto de caja de $2.500.000 con $20.000 de
  fondo, así que lo esperado queda negativo. Va al módulo Cierres de caja.
  repro: SQL sobre `cierres_de_caja` y `gastos` (`cierre_id`) del 21/11, turno 2.
  **Criterio**: (a) el cierre no acepta gastos de caja que dejen lo esperado en negativo;
  (b) los acepta con aviso.
  **Descartado el 2026-11-26: el cierre se cuenta a ciegas; frenar el gasto le diría al cajero cuánto tendría que haber. El admin lo ve en rojo en Caja.**

### Reportes · tercera vuelta (2026-11-26)

Pedido de Santiago: «hacelo de vuelta a ver si encontrás más cosas». Lentes nuevas: los
controles (cambiar el período con una comparación elegida), la ventanita del gráfico, si las
tablas explican el total, un período de una semana y uno de un año, y la ayuda contra las
pantallas. Todo se arregló en el mismo pedido 123, con su test visto en rojo.

- [x] **23 · 🟡 Las tablas comparadas no explicaban el cambio del total.** Una fila nueva decía
  «—» y la que estaba y ya no, no salía: en Balance de la semana del 20/11, Mercadería
  +$1.793.600, Impuestos -$1.138.000 y Otros «—» no daban los +$590.600 del total.
  Causa: `compararFilas` (`src/lib/reportes/comparacion.ts`).
  **Arreglado: la fila nueva compara contra cero y las que se fueron salen al final, en cero
  (`aCero`), en Productos, Categorías, Tipos, Gastos y Balance; test en `comparacion.test.ts`.**
- [x] **24 · 🟡 Tocar Hoy, Semana o Mes con una comparación elegida la dejaba en su fecha.** Con
  la comparación desde el 01/10, «Semana» comparaba la semana del 20/11 con la del 01/10.
  **Arreglado: los botones rápidos vuelven al período anterior (`Periodo.tsx` deja afuera
  `cdesde`); visto en el 3210: compara con la semana del 13 al 19/11.**
- [x] **25 · 🟡 La ventanita del gráfico no decía de qué día era la comparación.** Sobre el 13/11
  mostraba «Comparación: $985.800» sin decir que era el 13/10.
  **Arreglado: «Comparación (13/10)» (`nombreEnLaVentanita`, `etiquetaDeComparacion`, con test).**
- [x] **26 · 🟡 Caja en un año: el gráfico seguía largo y las fechas sin año.** 6.865 px de alto,
  y «27/11 Noche» podía ser de 2025 o de 2026.
  **Arreglado: como mucho las 31 diferencias más grandes, en orden de fecha, y el año corto si
  el período cruza de año (`diferenciasDelGrafico`, con test).**
- [x] **27 · 🔵 Balance de una semana mostraba «Mes a mes» con una sola barra de «nov 2026»**, que
  repetía las tarjetas con el nombre del mes entero.
  **Arreglado: sale solo si el período toca más de un mes (`muestraMesAMes`, con test).**
- [x] **28 · 🔵 «1 ventas».** En la tabla por día del celular, y «1 cierres» en Caja.
  **Arreglado: `cuantas` (con test).**
- [x] **29 · 🔵 La ayuda no decía que Ganancia y Caja no comparan**, ni lo nuevo del gráfico de
  Caja, el color del punto y las filas en cero. **Arreglado en `ayudasDeControl.ts`.**

### Costos, segunda vuelta (2026-11-28)

Repro de los cuatro: `docs/verificacion/costos-2026-11-28.sql`, un bloque por hallazgo, cada
uno en una transacción que termina en `rollback`.

- [x] **30 · 🟠 Corregir el contenido de una forma de compra cambia el costo de lo ya
  comprado.** Si en Materia prima la «Bolsa de 25 kg» de harina pasa a decir 50 kg (porque
  ahora viene la grande), la última compra, que fue de bolsas de 25 kg, se lee como de 50: la
  harina pasa a costar la mitad. `costo_de_insumos` divide el precio de la compra por el
  `contenido` de hoy de `formas_de_compra`. `renglones_de_compra` no guarda el contenido, y
  el admin puede cambiarlo (grant `update (contenido)`, sin traba en
  `formas_de_compra_reglas`). Medido: Harina 000 de $0,72 a $0,36 el gramo, 6 formas cambian
  de costo y la Baguette baja de $207,34 a $114,64. Las ventas que se hagan después guardan
  ese costo falso. Es bug, de Materia prima. Propuesta: no dejar cambiar el contenido de una
  forma que ya tiene compras (como `PI303` con la unidad) y que se cree una forma nueva, o
  guardar el contenido en cada renglón de compra. **Arreglado en el pedido 147:
  `formas_de_compra_reglas` frena el cambio (`PI306`) y Materia prima dice «Esa forma ya tiene
  compras: para otro tamaño, agregá una forma nueva.»
  (`tests/reglas/contenido-con-compras.base.test.ts`).**
- [x] **31 · 🟠 Sumar una forma por unidad a una categoría que se vende por peso da un costo
  falso.** La receta de Palmeritas rinde 1.600 g (Clásicos se vende Por cuarto). Al sumarle a
  la categoría una forma «Unidad», la base pasa a leer ese rinde como 1.600 **unidades**: la
  Unidad sale con costo $2,75, estado `ok` y una ganancia de casi 100 %, y cada venta guarda
  ese costo. `costos_de_productos_del_local`: con alguna forma por unidad en la categoría,
  `receta_costo` (el rinde) se toma como unidades sin mirar en qué se cargó. La doc dice que
  en una categoría mixta la receta rinde en unidades: el problema es el paso de una cosa a la
  otra, con recetas ya cargadas en gramos. Es bug. Propuestas, sin decidir: guardar en la
  receta en qué rinde (gramos o unidades) y no dar costo si no coincide con la categoría, o
  avisar en Inicio las recetas en gramos de una categoría que se volvió mixta. **Arreglado en el
  pedido 147 con la primera: `recetas.rinde_en_gramos` se anota al guardar. La Unidad queda sin
  costo y el Por cuarto sigue en $747,59 (`tests/reglas/rinde-de-la-receta.base.test.ts`).**
- [x] **32 · 🟠 En una categoría mixta, un producto que no vende la forma por unidad queda
  sin costo y sin dónde arreglarlo.** Mismo armado: la Chipa no vende la «Unidad» (forma
  apagada). Costos dice «Falta la medida en el Menú o una receta propia» en el Por cuarto,
  porque la base mira **todas** las formas de la categoría (`con_unidades`, sin las
  apagadas). La página de la receta mira solo las que el producto vende:
  `recetaPorTamano` (`src/lib/costos/resumenDeReceta.ts`) da falso y
  `rindeEnGramos` (`src/lib/costos/medida.ts`) da verdadero. Muestra una sola receta que
  «rinde en gramos» y ninguna receta propia para cargar. Es desacuerdo entre capas, sobre
  código de la otra sesión sin commitear (pedidos 132 y 139). Propuesta: que las dos capas
  decidan con las mismas formas, o las de la categoría o las que vende el producto. **Arreglado
  en el pedido 147: la base decide con las formas que vende el producto, como la página. La
  Chipa vuelve a $1.688,14 el cuarto.**
- [x] **33 · 🟡 Editar una venta vieja le pone el costo de hoy.** `ventas_editar` borra los
  renglones y los vuelve a cargar, y el disparador `costo_al_vender` les pone el costo del
  momento de la edición. Una venta del 1/10 a la que el admin le cambia solo el medio de pago
  pasa de $581,69 a $608,18 de costo. Contradice «la ganancia de octubre sale con la harina
  de octubre» (`docs/modulos/11-costos.md`). Hoy no hay ninguna venta editada, y Caja solo
  edita en los primeros 30 minutos: por eso es 🟡. Es de Ventas. Propuesta: en la edición,
  conservar el costo de los renglones que siguen con el mismo producto y la misma forma.
  **Arreglado en el pedido 147 así: la venta del 1/10 queda en $581,69
  (`tests/reglas/editar-conserva-el-costo.base.test.ts`).**

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 7 | Controles | comparación elegida y después Hoy, Semana y Mes; «Comparar con otro período» | 24 |
| 8 | La ventanita | el gráfico con el mouse encima, por día y por mes | 25 |
| 9 | Las tablas explican el total | Balance y Gastos de una semana contra la anterior | 23 |
| 10 | Largos extremos | una semana y un año en Caja, Balance y Ventas; 62 días pagina en 2 | 26, 27 |
| 11 | Textos | el celular de Ventas, Caja, Ganancia, Balance y Categorías; la ayuda contra las 9 pantallas | 28, 29 |
| 12 | Auto-revisión | releí los arreglos de la segunda vuelta en pantalla: comparación del mismo largo, tarjetas del celular, punto de color, «Mes a mes», días en cero | — |

## Verificado y sano

- **Vender en el mostrador:** venta idempotente por clave (el doble toque guarda una sola);
  traba a la hora del cierre antes de validar; precio del menú leído en la base y rechazo
  si cambió con el ticket armado; producto, categoría y presentación activos; cantidades
  enteras desde 1; uno o dos medios distintos, cada uno mayor que cero, que suman el total.
  En `mantecatest`, las 3812 ventas cerradas cuadran: total = renglones = pagos. Anular una
  venta la saca de las ventas por día, por producto, la ganancia, los totales de Ventas y lo
  esperado en efectivo del cierre de su turno.

- **Cierres de caja:** lo esperado de cada turno suma sus ventas por medio, sin anuladas
  ni canceladas, y el mediodía no mezcla la noche
  (`tests/verificacion/cierres-esperado.base.test.ts`); anular un cierre anula sus gastos
  y pide motivo; un turno por cierre; la noche no va antes que el mediodía de hoy; todos
  los tipos se controlan salvo Local.

- **Ventas, lista y carga a mano:** 7 archivos de base (47 en verde: reglas, RLS, totales
  por tipo, quién la cargó, borrar un tipo) y 23 de 24 pruebas en vivo de Ventas y Tipos de
  venta. Anular una venta la saca de todos los números (la misma prueba que el mostrador,
  `tests/verificacion/vender-anular.base.test.ts`).

- **Gastos:** 10 archivos de base (106 en verde: reglas, RLS, recurrentes, por pagar,
  repetidos, por categoría) y 40 pruebas en vivo de Gastos, Fijos, Por pagar y Categorías
  en computadora, todas en verde.

- **Compras:** 27 de base en verde (recibir con total, gasto y por pagar; pedir y recibir;
  bonificación; doble envío; anular y volver al precio anterior; armar sobre un gasto de caja
  y devolverlo a Sin clasificar; RLS) y las 9 pruebas en vivo en computadora, después de
  que la prueba esperara la carga de la página (`e2e/compras.spec.ts`: se eligía el
  proveedor antes de que React cargara; la prueba se corrigió, la pantalla no tenía nada).

- **Costos:** 46 de base en verde, con los dos que no habían corrido (volver a la receta
  del producto, ganancia de lo vendido); 10 pruebas en vivo en computadora en verde, después
  de corregir tres errores de la prueba (esperar la carga, la etiqueta exacta «Insumo 1» y
  elegir el insumo por su id); el costo con desperdicio, rinde, unidades y agregado; la
  receta propia; el precio del menú igual que el del mostrador.
  Segunda vuelta (2026-11-28): los 54 costos del Local de ejemplo recalculados por fuera dan
  lo mismo que la app; sugerido, porcentaje y «debajo» también. Anular una compra devuelve el
  insumo al precio de la compra anterior y mueve el costo de los productos. Cada venta guarda
  el costo de su momento: lo de meses anteriores no cambia con el precio de hoy. Caja recibe
  0 insumos y 0 costos, y las funciones internas no se pueden llamar desde la app. Los
  márgenes van de 1 a 95 % (el sugerido nunca divide por cero), y el disparador de la venta
  tarda 15 ms por renglón.

- **Materia prima:** 52 de base en verde (RLS, reglas, costo por referencia y por compra,
  servicio); 12 pruebas en vivo y `e2e/verificacion-insumo-en-recetas.spec.ts` (la columna
  «En recetas» y las recetas en la ficha) en verde.

- **Inicio:** `tests/servicios/inicio.base.test.ts` (10 en verde: avisos, resultado, más
  vendidos, semana) y 30 de 32 pruebas en vivo de Inicio en computadora; el aviso de
  productos debajo del mínimo sale de la misma lista que Costos (`cuantosDebajoDelMinimo`,
  probado en `tests/servicios/costos.base.test.ts`); el resultado del mes usa el mismo
  cálculo que Reportes.

- **Reportes:** 7 archivos de base (32 en verde, con la ganancia de lo vendido y los
  reportes largos que se piden de a tandas) y 20 pruebas en vivo; el reporte Ganancia por
  producto abre y muestra ganancia y porcentaje
  (`e2e/verificacion-reporte-de-ganancia.spec.ts`).

- **Auditoría, Proveedores, Menú y Usuarios:** 25 archivos de base (249 en verde: RLS de
  cada tabla, roles, contraseñas temporales, primera cuenta, menú público, fotos, aumentos,
  auditoría con valor anterior y nuevo, nombres de las tablas nuevas) y 96 pruebas en vivo
  en computadora (auditoría, proveedores, menú, usuarios, cuenta, registro y acceso), todas
  en verde. Ya estaban verificados en octubre; esta pasada confirma que lo de noviembre no
  los rompió.

## Descartado — NO re-proponer

| # | Qué se propuso | Por qué NO | Cuándo |
|---|---|---|---|
| 2 | Que el mostrador pregunte si se cobró en la caja cuando el tipo no es Local | Decidido por Claude («lo que creas mejor»): en el mostrador todo entra por la caja, y el cierre por tipo de venta (pedido 99) ya controla aparte cada tipo que no es Local. Santiago puede reabrirlo | 2026-11-19 |

## Vender en el mostrador · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | `ventas_guardar_mostrador` y sus cuatro funciones (tipo, validar, renglones, pagos), la acción y el esquema de `src/lib/vender` | 1 |
| 2 | Ejecución | `tests/servicios/vender.base.test.ts`, `tests/rls/vender.base.test.ts`, `tests/servicios/caja-con-el-mostrador.base.test.ts` (23 en verde) y `e2e/vender.spec.ts` en computadora (12 en verde) | — |
| 3 | Números y bordes | SQL: total contra renglones y contra pagos en las 3812 ventas cerradas (0 diferencias); validación de pagos (cero, repetido, de más) leída contra la función | — |
| 4 | Criterios | «una venta», «el día» y el precio, anotados en el registro | — |
| 5 | Lógica por actor | caja vende sin ver lo vendido; admin entra desde Ventas; el tipo elegible | 2 |
| 6 | Reversa y propagación | `tests/verificacion/vender-anular.base.test.ts`: vender, medir 5 números, anular, medir (verde) | — → **cierra** |

## Cierres de caja · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | `cierres_guardar` (turno, `PC301`, `PC309`), `cierreACargar`, `ElegirTurno`, el formulario | — |
| 2 | Ejecución | 17 archivos de base de cierres y caja (156 de 158 en verde) y 5 pruebas en vivo de Caja en computadora (35 de 37) | 3, 4 |
| 3 | Números y bordes | `tests/verificacion/cierres-esperado.base.test.ts`: lo esperado por turno y medio con anuladas y canceladas (verde) | — |
| 4 | Criterios | «qué ventas espera un cierre» y «qué turno toma», contra Vender | 4 |
| 5 | Lógica por actor + auto-revisión | caja carga a ciegas; el día sin abrir que falló pasa aislado (datos compartidos, no hallazgo) | — |
| 6 | Reversa y propagación | anular un cierre con un gasto pasado a compra (rojo) | 5 |
| 7 | Lente nueva: los 2 rojos de la prueba en vivo, uno por uno con sus capturas | ambos son el #4, no fallas aparte | — → **cierra** |

## Ventas — lista y carga a mano · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | carga a mano (fecha no futura, en la caja con su turno), anular con motivo, tipos de venta | — |
| 2 | Ejecución | 7 archivos de base (47 en verde) y `e2e/ventas.spec.ts` + `e2e/ventas-canales.spec.ts` en computadora (23 de 24) | 6 |
| 3 | Números y bordes | totales que siguen al filtro de tipo (`ventas-por-tipo.base.test.ts`), total = renglones = pagos en las 3812 ventas | — |
| 4 | Criterios | «una venta» y lo esperado de la caja, iguales a Vender y Cierres | — |
| 5 | Lógica por actor + auto-revisión | el rojo de la prueba en vivo era la prueba, no la pantalla: con ventas, Cheaf pide desactivar | — |
| 6 | Reversa y propagación | anular saca la venta de reportes, ganancia, totales y caja (ver Vender) | — → **cierra** |

## Gastos · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | `reglas_de_gastos` (anulado, de caja, medio, categoría y proveedor, la salida de Compras), lo por pagar y su pago | 7 |
| 2 | Ejecución | 10 archivos de base (106 en verde) y 4 pruebas en vivo en computadora (40 en verde) | — |
| 3 | Números y bordes | totales por categoría y por mes, por pagar, repetidos (`gastos-por-categoria`, `gastos-por-pagar`, `gasto-repetido`) | — |
| 4 | Criterios | «un gasto cuenta el día que se paga» y lo anulado fuera, iguales en Reportes y Compras | — |
| 5 | Lógica por actor | Mercadería a mano avisa que no cambia precios; un gasto de caja se clasifica, no se anula suelto | — |
| 6 | Reversa y propagación | anular el gasto de una compra (rojo) | 7 → **cierra** |

## Compras · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | `compras_recibir`, `compras_pedir`, `compras_desde_gasto`, `compras_anular`, las acciones y los esquemas | — |
| 2 | Ejecución | 27 de base y `e2e/compras.spec.ts` en computadora (9 en verde tras corregir la espera de la prueba) | — |
| 3 | Números y bordes | total = renglones + otros cargos, gasto y por pagar con el total, bonificación a $0, renglones de más en un gasto de caja (`PU307`) | — |
| 4 | Criterios | el precio del insumo: la última compra recibida por fecha de compra, contra Costos y Materia prima | — |
| 5 | Lógica por actor | la lista del mes con pedidos arriba | 8 |
| 6 | Reversa y propagación | anular un cierre con su gasto de caja pasado a compra (#5) y anular desde Gastos el gasto de una compra (#7) | 5, 7 → **cierra** |

## Costos · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | `recetas_guardar`, `recetas_usar_la_del_producto`, `costos_de_productos`, las acciones, el formulario de la receta y Ajustes | — |
| 2 | Ejecución | 4 archivos de base (46 en verde) y `e2e/costos.spec.ts` (10 en verde tras corregir la prueba) | — |
| 3 | Números y bordes | costo con desperdicio y rinde, redondeo a la mitad, receta propia más agregado, sugerido a $100, el mínimo justo | — |
| 4 | Criterios | precio del menú (propio o de la categoría) igual en Costos y en el mostrador; el costo de la venta sale de la misma función | — |
| 5 | Lógica por actor | Ajustes avisa que cambiar una presentación cambia toda la categoría; el margen fuera de rango se explica | — |
| 6 | Reversa y propagación | desactivar un insumo que está en una receta (rojo en la pantalla) | 9 → **cierra** |

Segunda vuelta (2026-11-28, a pedido de Santiago: «analizá si realmente se calcula bien el
costo»), sobre el estado de `mantecatest` con el trabajo sin commitear de la otra sesión:

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 7 | Cadena | `costo_de_insumos`, `costos_de_productos_del_local`, `costo_de_los_renglones`, `costo_al_vender`, `ventas_editar`, `compras_cargar_renglones`; grants y constraints de las 7 tablas | — |
| 8 | Ejecución | los 68 puros de `src/lib/costos` y de las pantallas, en verde | — |
| 9 | Números y bordes | los 54 costos del Local de ejemplo recalculados por fuera (compra o referencia, rinde, desperdicio, medida, agregado, receta propia): 54 de 54 iguales; sugerido, porcentaje y «debajo» de las 54 contra la cuenta exacta en SQL | — |
| 10 | Criterios | qué formas mira una categoría mixta, en la base, la receta e Inicio | 32 |
| 11 | Lógica por actor | cambiar la bolsa en Materia prima; sumar una Unidad a una categoría por peso; la última compra contra la referencia | 30, 31 |
| 12 | Reversa y propagación | anular la última compra de harina (vuelve a la anterior: $0,72 a $0,716 el g, Baguette $207,34 a $206,31); editar una venta de octubre | 33 |

Los cuatro se arreglaron en el pedido 147. Los bloques del `.sql`, corridos de nuevo, dan lo
esperado: Chipa a $1.688,14, la Unidad de prueba sin costo, la venta del 1/10 en $581,69 y el
cambio de contenido rechazado.

## Materia prima · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | insumos y formas de compra, `formas_de_compra_reglas` (`PI301`, `PI302`), `insumos_reglas` (`PI303`), `costo_de_insumos` | — |
| 2 | Ejecución | 3 archivos de base (52 en verde), `e2e/materia-prima.spec.ts` (12) y la prueba nueva de recetas en la ficha | — |
| 3 | Números y bordes | costo por kilo, litro y unidad, redondeo, la forma cambiada por última vez, la forma desactivada fuera | — |
| 4 | Criterios | el precio del insumo, igual en Materia prima, Costos y Compras | — |
| 5 | Lógica por actor | el nombre repetido avisa y deja seguir; la unidad no cambia si está en una receta | — |
| 6 | Reversa y propagación | desactivar un insumo que está en una receta: su receta lo pierde de vista (es el #9, de Costos) | 9 → **cierra** |

## Inicio · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | `datosDelInicio` y cada consulta que junta, con el aviso de margen nuevo | — |
| 2 | Ejecución | `tests/servicios/inicio.base.test.ts` (10) y 4 pruebas en vivo de Inicio en computadora (30 de 32) | 10 |
| 3 | Números y bordes | los 2 rojos uno por uno: el mes en cero sin barra y sin mes anterior sin variación es lo correcto | — |
| 4 | Criterios | «ventas del mes» igual a Reportes (`datosDelResultado`); «debajo del mínimo» igual a Costos | — |
| 5 | Lógica por actor | caja no ve Inicio de admin; cada aviso lleva a donde se resuelve | — |
| 6 | Reversa y propagación | una venta anulada sale de los números que comparte con Reportes (ver Vender) | — → **cierra** |

## Reportes · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | cada reporte y su función, `reportes_exigir_admin`, la lista y el período | — |
| 2 | Ejecución | 7 archivos de base (32) y `e2e/reportes.spec.ts` (20), más el reporte de ganancia abierto en la pantalla | — |
| 3 | Números y bordes | ganancia sobre lo que tiene costo y lo que no aparte; 2 × $1.000 con costo $350 da $1.300 y 65 % | — |
| 4 | Criterios | «una venta» igual en todos los reportes, Inicio, Ventas y Cierres | — |
| 5 | Lógica por actor | caja no ve reportes (`42501`) | — |
| 6 | Reversa y propagación | la venta anulada sale de por día, por producto y ganancia (ver Vender) | — → **cierra** |

### Reportes · segunda vuelta · pasadas (2026-11-26)

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | las 9 páginas, `periodos`, `comparacion`, `agrupar`, `consultas`, las funciones `reporte_*`, `ganancia_por_producto` y `cierres_turnos_pendientes` | 11, 16, 17 |
| 2 | Ejecución | los 9 reportes con Playwright en computadora y celular (Local de ejemplo, cuenta `ejemplo.admin` pasada a admin un rato y devuelta a invitado); `verificacion-reportes.test.ts` en rojo sin el skip | 11, 12, 13 |
| 3 | Números y bordes | noviembre contra SQL: ventas $27.630.800 y 1202, octubre $38.215.700 y 1666, gastos $29.688.400 contra $28.477.600: igual en Ventas, Productos, Categorías, Tipos, Ganancia y Balance. Bordes: `pagina=999` va a la última, fechas invertidas se ordenan, fechas inválidas vuelven al mes, un período futuro dice que no hay ventas, Hoy sin ventas lo dice, ningún reporte se desborda a 390 px | 14, 18, 19, 21 |
| 4 | Criterios | «una venta» sigue igual en todos; «el largo de la comparación» y «cómo se suma una cantidad» son criterios nuevos (abajo) | 11, 14 |
| 5 | Lógica por actor + auto-revisión | el admin que lee una tarjeta: el color del punto y el título del gráfico. Revisé el Ticket promedio del caso de Santiago: es un promedio, así que sí se puede comparar con otro largo (no es hallazgo) | 15, 20 |
| 6 | Reversa y propagación | lo anulado no entra en ninguna función de reporte (filtros `not anulado` revisados); un gasto de caja anulado sale del cierre (ver Cierres) | 22 (de Cierres) |

Registro de criterios, filas nuevas: «con qué largo se compara» lo resuelve
`periodoAnterior` con el mismo largo, y la comparación elegida acepta cualquiera (#11).
«Cuánto se vendió» de un producto se cuenta en formas de venta en Ganancia (#14) y por forma
en Productos.

## Auditoría, Proveedores, Menú y Usuarios · pasadas

| # | Lente | Qué ejercité | Hallazgos |
|---|---|---|---|
| 1 | Cadena | las acciones de cada módulo y sus RLS, con lo que les sumaron Compras y Costos | — |
| 2 | Ejecución | 25 archivos de base (249) y 96 pruebas en vivo en computadora | — |
| 3 | Números y bordes | aumentos de precios, totales pagados por proveedor, primera cuenta | — |
| 4 | Criterios | «desactivado» oculto en lo nuevo y visible en el historial (proveedor, insumo) | — |
| 5 | Lógica por actor | invitado, caja, encargado y desactivado reciben rechazo; admin de otro local no ve nada | — |
| 6 | Reversa y propagación | desactivar un proveedor deja sus compras y gastos; desactivar un producto lo saca de Vender | — → **cierra** |

## Reversas de las migraciones nuevas

Probadas el 2026-11-20 en mantecatest, dentro de una transacción con `rollback`: los `drop`
y `alter` de las reversas de `20261119190000_compras_y_sus_gastos`,
`20261119180000_volver_a_la_receta_del_producto`, `20261119170000_costo_de_lo_vendido`,
`20261119160000_compras` y `20261119140000_recetas_y_costos`, de la más nueva a la más vieja,
corren sin errores de dependencias, y la base queda intacta (se comprobó después). Las
funciones que las reversas vuelven a crear son copias de versiones que ya estuvieron
aplicadas en esta base. La de `20261119120000_materia_prima` se probó el 2026-11-19, con la
migración vuelta a aplicar.
