# Ventas

Módulo 10 de `PROPUESTA.md`. Sexto paso del orden de construcción.

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo: se acordó con
Santiago el 2026-10-06, se rehízo el 2026-11-18, cuando Manteca dejó Fudo (pedido 89), y se puso
al día el 2026-11-21 con lo que Santiago decidió en el pedido 102. La parte técnica se escribe al
construirlo.

## Para qué

Tener en el sistema todo lo que se vendió, cargado en el momento de cobrar, para saber cuánto
entró y calcular lo que debería haber en la caja.

## Quién lo usa

| Quién | Qué hace acá |
|---|---|
| Caja | Vende en el mostrador y ve todas las ventas del local, con sus totales. Corrige una venta durante la hora siguiente a cobrarla y anula las de hoy del mostrador mientras su turno no tenga cierre, siempre con motivo (Santiago, 2026-12-18, pedido 231; antes, desde el pedido 102, veía solo las de los últimos 30 minutos) |
| Encargado | Lo mismo que el admin, menos los tipos de venta (pedido 231) |
| Admin | Vende en el mostrador, ve todas las ventas, las edita y las anula |

## De dónde salen las ventas

Todas se cobran en el mostrador, en Vender, en el momento de cobrar: las cobra Caja o el admin.

Manteca dejó Fudo y registra sus ventas acá (Santiago, 2026-11-18). El sistema no factura: la
facturación sigue fuera del sistema, como antes.

La carga a mano se sacó (Santiago, pedido 102): primero el botón «Cargar venta» y después la
pantalla `/admin/ventas/nueva`, con su acción. Las ventas viejas cargadas a mano siguen en la
lista, como están.

## Vender en el mostrador

Pantalla `/admin/vender`, pensada para una pantalla táctil de computadora o tablet. También anda
en el celular. A la izquierda, lo que se vende; a la derecha, la cuenta del cliente.

- **Productos.** Arriba, un buscador y las categorías del menú en su orden; abajo, los productos
  activos de la categoría, se muestren o no en la carta (el agua se vende aunque no esté en la
  carta). Cada producto muestra sus formas de venta con su precio (Docena, Media docena, Unidad):
  un toque suma una. Lo que ya está en la cuenta se pinta distinto.
- **Por peso** (pedido 102). Lo que se vende por peso abre la balanza: viene el peso de la forma,
  se cambia con − y + de a 50 g, escribiéndolo o con un atajo (100, 250, 500 g o 1 kg), y se
  cobra en proporción. Tocando el peso en la cuenta, se vuelve a pesar.
- **Docena variada** (pedido 102). Las facturas sueltas de una categoría se juntan: cada 12 se
  cobra la docena y, si sobran 6 o más, la media docena, aunque sean distintas, solo si así sale
  menos. En la cuenta dicen «por cantidad», con el desglose y cuánto se ahorra.
- **Surtidas** (pedido 102; Santiago, 2026-12-17, pedido 226). La caja cobra antes de saber qué
  facturas elige el cliente: una categoría con «Mismo precio para todos» y formas por unidades (hoy,
  Facturas) es una sola tarjeta con Docena, Media docena y Unidad, sin elegir cuáles ni armarlas
  después. En la cuenta dicen «Facturas surtidas · Docena». Las facturas una por una no aparecen en
  Vender (en la carta, sí); un producto con una forma de precio propio sigue, solo con esa forma.
  El costo de lo surtido es el promedio del costo de esa forma en las facturas con receta; sin
  ninguna, queda sin costo. Reportes las muestra como «Facturas surtidas».
- **La cuenta.** Cada renglón con el producto, la forma, la cantidad (con − y +) y el subtotal, y
  el total abajo. Se puede sacar un renglón. «Cambiar precio» le pone otro precio a un producto,
  con motivo (pedido 102).
- **Cobrar** abre una ventana con el total a la vista:
  - el tipo de venta, que viene Local;
  - el medio: efectivo, débito, crédito, QR o transferencia. «Paga con dos medios» suma un
    segundo medio: se escribe cuánto va con el primero y el resto va con el segundo;
  - «Hacer un descuento»: por porcentaje (con hasta dos decimales, «7,5 %»), por monto fijo o
    escribiendo el total final, con motivo (pedido 102). Si falta el motivo o el número está mal,
    abajo dice qué falta y no se cobra: antes cobraba el total entero sin avisar (pedido 239);
  - «Confirmar cobro», que la guarda.
- **Al guardar,** lleva a Ventas. Si hubo efectivo, ahí se abre «Calcular vuelto»: se escribe con
  cuánto pagó el cliente y muestra el vuelto. Se cierra sola a los 5 segundos si no se la toca
  (pedido 102).
- **Sin conexión** (pedido 102), la venta queda en el equipo y se manda sola cuando vuelve
  internet; arriba avisa cuántas faltan mandar, y también en Cargar cierre. Al mandarse tarde, toma
  la fecha y el turno del momento en que llega. Desde el pedido 239:
  - una que la base rechaza (cambió un precio, un producto ya no se vende) no frena a las demás:
    queda con su motivo, y se corrige en la cuenta o se descarta con motivo, que queda en Auditoría;
  - si espera el cierre del turno, la caja del día siguiente o que alguien ingrese, sigue probando sola;
  - la que cobró otra persona no se manda sola: se manda a nombre de quien ingresó o se descarta;
  - con la sesión vencida al cobrar pasa lo mismo que sin internet: la venta no se pierde.
- **La oferta** (pedido 239): si con una factura más se paga menos (5 sueltas contra la media
  docena), la cuenta lo dice.

### Reglas del mostrador

1. El precio es el del menú y lo calcula el servidor. Por excepción de Santiago (pedido 102), se
   puede cambiar el precio de un producto (una promo, Pedidos Ya) y hacer un descuento, siempre
   con motivo: queda marcado en la venta («precio a mano») y en Auditoría. Un precio a mano no
   cambia el menú. Pedidos Ya se cobra a mano en cada venta, sin lista de precios propia.
2. Si un precio del menú cambió con la cuenta armada, no se cobra: la pantalla avisa y trae los
   precios nuevos.
3. Se paga con uno o dos medios distintos, cada uno mayor que cero, que suman el total.
4. La fecha es hoy en Argentina y no se elige.
5. El tipo de venta viene Local y se puede cambiar, por ejemplo a PedidosYa o Mayorista
   (pedido 90). Lo que se vende en el mostrador se cobra siempre en la caja del local: los
   tipos que no son Local se controlan aparte en el cierre (pedido 99).
6. Un doble toque en Confirmar cobro guarda una sola venta.
6. bis. Cada venta guarda su turno de caja, Mediodía o Noche, y a la hora de cierre de un turno
   el mostrador se traba hasta cargar su cierre o postergarlo (pedido 98, ver
   `06-cierres-de-caja.md`).
7. Caja ve las ventas y lo vendido en el día (Santiago, 2026-12-18, pedido 231). El cierre lo
   sigue contando a ciegas: la carga no le muestra cuánto debería haber (ver
   `06-cierres-de-caja.md`).
8. Caja anula con motivo las ventas de hoy del mostrador mientras su turno no tenga cierre;
   después, o si es de otro día, le avisa al encargado o al admin (pedido 231).
9. Se vende solo un producto activo con precio en esa forma de venta.

## Pantallas

### Vender (`/admin/vender`)

La de "Vender en el mostrador". Se entra con el botón Vender de arriba de Ventas; Caja tiene además
la tarjeta de su Inicio. No va en la barra de nadie, y mientras se vende queda marcada Ventas. En la
de Caja van Ventas, Cierres y Mi cuenta: Vender y Cargar cierre parecían repetidos al lado de Ventas
y Cierres, y cada uno es el botón de arriba de su sección (Santiago, 2026-12-19, pedido 236).

### Ventas (`/admin/ventas`)

- **El admin** ve todas, de a 25 por página. Cada fila dice la fecha y la hora, el tipo de venta,
  quién la cobró, el medio, el descuento, el estado (Cerrada o Anulada, y Editada si se editó) y
  el total. No muestra el origen: el origen es el tipo de venta (Santiago, pedido 102).
- **Filtros:** el período (arranca en Hoy; Semana, Mes o Personalizado, con calendario;
  2026-11-21), el medio de pago, el tipo de venta, el empleado y el estado.
- **Arriba,** Cobrado, Ticket promedio y Anuladas, que siguen a los filtros, y los botones Vender
  y Tipos de venta.
- **Caja** y el **encargado** ven lo mismo que el admin, sin el botón de Tipos de venta (pedido 231).

### Una venta (`/admin/ventas/[id]`)

- Lo que llevó (producto, cantidad, precio y subtotal), el total y los datos: con qué se cobró (y
  cuánto con cada medio, si fueron dos), el tipo de venta, el comentario y quién la cargó.
- El descuento con su motivo, el precio cambiado a mano y la docena variada como precio por
  cantidad.
- Editar (el encargado y el admin siempre, Caja durante la hora siguiente) y Anular (el encargado y
  el admin; Caja, las de hoy antes del cierre de su turno). Una anulada lo dice
  arriba, con el motivo.

### Editar una venta (`/admin/ventas/[id]/editar`)

El mostrador con la venta cargada: se cambian los productos, las cantidades, los precios, el tipo
de venta, el medio y el descuento, con motivo (pedido 102).

### Tipos de venta (`/admin/ventas/canales`)

Se suman, se ordenan arrastrando (es el orden de los botones de Vender; pedido 102), se prenden o
apagan, se renombran y se borran si nunca se usaron. Local no se renombra, no se apaga ni se borra.

Cada tipo, menos Local, tiene el interruptor «Se controla en el cierre» (pedido 126, Santiago
2026-11-26: deja sin efecto lo del 2026-11-19, cuando todos se controlaban y nadie lo cambiaba). Un tipo
nuevo nace prendido. Apagarlo hace que el cierre deje de pedir lo facturado de ese tipo y de
compararlo; los cierres ya guardados conservan lo anotado, y al editarlos ya no se pide.

## Reglas

1. "El día" de una venta es el día calendario en Argentina en que se cobró.
2. Lo anulado no cuenta en ningún total y sigue visible.
3. Una venta se edita con motivo (excepción de Santiago a «una venta no se edita», pedido 102): el
   encargado y el admin siempre, y Caja durante la hora siguiente (pedido 231; eran 30 minutos). Queda marcada como Editada, con el motivo, quién y
   cuándo, y Auditoría guarda cómo estaba y cómo quedó. Cada renglón que ya estaba conserva el
   precio con que se cobró, aunque el menú haya cambiado o el producto ya no se venda; lo que se
   suma va al precio de hoy (pedido 239; antes se recalculaba todo). El costo de cada renglón que sigue con el mismo
   producto y la misma forma es el que guardó al cobrarse; lo que se suma o cambia de forma toma el
   de hoy (pedido 147).
4. Lo esperado de la caja suma lo cobrado en el mostrador. De las ventas viejas cargadas a mano,
   suman solo las que se marcaron como cobradas en la caja del local.
5. Si cambian las ventas de un turno (se cobra, se edita o se anula una), el resultado de su cierre
   cambia solo: se calcula al mostrar.

## Casos de borde

- Se vende o se edita una venta después de cargado el cierre de su turno: el resultado del cierre
  cambia y puede quedar con diferencia.
- Se desactiva un producto con la cuenta armada: no se cobra, la pantalla dice cuál salió y se
  saca de la cuenta.
- Un empleado desactivado con ventas: siguen a su nombre.
- Se cae la conexión justo al cobrar y la venta sí se guardó: el reintento no la duplica.
- Una venta que esperó sin conexión toma la fecha y el turno de cuando llegó.

## Qué queda en la auditoría

- Cada venta: quién, cuándo y todo lo cobrado, con el precio a mano y el descuento, y sus motivos.
- Cada edición: cómo estaba, cómo quedó, quién, cuándo y el motivo.
- Cada anulación, con quién, cuándo y el motivo.
- Cada venta sin mandar que se descarta: quién la cobró, qué llevaba, cuánto era y el motivo.

## Avisos en Inicio

De las ventas de hoy salen cuatro avisos de «Para atender»:

- los descuentos de 30 % o más (pedido 102);
- las ventas editadas después de cobrarlas (pedido 102);
- los productos cobrados por debajo del precio del menú, con cualquier baja y su motivo (pedido
  104): el que tenía al cobrar, si quedó guardado (pedido 239);
- las ventas de 5 veces o más el ticket promedio de los últimos 30 días, si en esos días hubo al
  menos 20 ventas (pedido 104).

Ver `09-inicio.md`.

## Fuera de alcance

- Facturar o emitir comprobantes.
- Mesas y pedidos abiertos.
- Imprimir.
- Cargar ventas a mano o con otra fecha (se sacó en el pedido 102).
- Descontar stock.
- El costo y la ganancia de cada venta (la ganancia por producto está en Reportes, pedido 97).

## Lo que quedó de Fudo

Hasta el 2026-11-18 las ventas iban a entrar de Fudo, por su API, y mientras tanto se subía su
Excel "Reporte-Ventas" (pedidos 59 y 84). Desde el pedido 89 se arranca de cero, sin traer el
historial: se sacan la subida del Excel, "Ventas de Fudo cargadas hasta", la fila "Sin detalle de
productos (Excel de Fudo)" de los reportes y la espera de los cierres. Las ventas de Fudo que ya
estén en la base quedan como están, con origen Fudo: nada se borra.

## Dónde se aparta de la propuesta

| Propuesta | Acá | Por qué |
|---|---|---|
| Las ventas se importan de Fudo | Se registran en el sistema, en el mostrador | Manteca dejó Fudo (Santiago, 2026-11-18) |
| Reemplazar Fudo, a futuro | Entra ahora, solo para registrar ventas en el mostrador | Decisión de Santiago, 2026-11-18 |
| Cada venta descuenta stock | No | Stock es de la segunda fase |

Falta reflejarlo en `PROPUESTA.md`, con el texto que defina Santiago.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Dónde se registran las ventas | En el sistema, en el momento de cobrar (Santiago, 2026-11-18) |
| Mesas | No: solo mostrador |
| Historial de Fudo | No se trae: se arranca de cero |
| Pantalla del mostrador | Táctil, de computadora o tablet |
| Medios por venta | Uno o dos |
| Precio en el mostrador | El del menú; con motivo, un precio a mano o un descuento (pedido 102) |
| Editar una venta | Sí, con motivo: el encargado y el admin siempre, y Caja durante la hora siguiente (pedidos 102 y 231) |
| Quién anula | El encargado y el admin; Caja, las de hoy del mostrador antes del cierre de su turno. Siempre con motivo (pedido 231) |
| Carga a mano | Se sacó (pedido 102) |
| Origen | No se muestra: el origen es el tipo de venta (pedido 102) |
| Facturación | Fuera del sistema |
| Tipos de venta (antes «canales»: Santiago cambió la palabra el 2026-10-28) | Lista que el admin cambia y ordena; Local es del sistema |

## Parte técnica

Primera parte construida el 2026-10-11 (pedido 30). El detalle está en
`docs/superpowers/specs/2026-10-10-ventas-design.md`.

- **Base:** tablas `ventas` (origen a mano o Fudo, identificador de Fudo único por local,
  estado, total), `renglones_de_venta`, `pagos_de_venta` (uno de los cinco medios del cierre)
  y `canales_de_venta` (Cheaf, Encargo, Venta a comercios y Otro). Las ve quien trabaja en
  su local (pedido 231); nadie inserta directo ni borra.
- **Venta a mano:** `ventas_guardar_manual` calcula cada subtotal (cantidad por precio,
  redondeado a centavos) y el total, y guarda venta, renglones y pago juntos. Rechaza un día
  futuro (`PV301`), una venta sin productos (`PV302`) y un tipo de venta o producto que ya no está
  disponible (`PV303`, `PV304`). Se anula con motivo (`PV306`) y no se cambia después
  (`PV305`); una de Fudo no se anula (`PV307`). Su pantalla se borró en el pedido 102.
- **Totales:** `ventas_totales` suma lo cobrado y, aparte, lo cancelado, sin lo anulado; con
  un medio, solo lo pagado con él.
- **Pantallas de entonces:** `/admin/ventas`, `/admin/ventas/nueva` (borrada en el pedido 102),
  `/admin/ventas/[id]` y `/admin/ventas/canales`.

### El mostrador (pedido 89)

Migraciones `20261118120000_origen_mostrador` (el origen `mostrador`, solo: un valor nuevo de
un enum no se usa en la misma transacción) y `20261118120100_vender_en_el_mostrador`.

- **Base:** `ventas.en_la_caja` (si suma a lo esperado del cierre; lo que ya estaba quedó en
  verdadero) y `canales_de_venta.de_sistema`. Cada local tiene su Local del sistema (lo crea un
  trigger al dar de alta un local); no se renombra, no se desactiva ni se borra (`PV312`).
- **Catálogo:** `catalogo_para_vender()`, para Caja y el admin activos: cada producto activo de
  una categoría activa, en cada forma de venta activa, con el precio que rige (el propio o el
  de la categoría), se muestre o no en la carta.
- **Guardar:** `ventas_guardar_mostrador(datos)` vuelve a calcular cada precio con el menú y
  devuelve `{ id, total_centavos }`. La misma clave devuelve la venta que ya estaba. Rechaza
  sin productos (`PV302`), un producto que no se vende (`PV304`), un precio que cambió
  (`PV310`), pagos que no son uno o dos medios distintos de más de $0 que suman el total
  (`PV311`) y una cantidad que no es un entero desde 1 (`PV313`). La fecha es hoy en
  Argentina; el tipo, Local; `en_la_caja`, verdadero.
- **Venta a mano:** `ventas_guardar_manual` guarda `en_la_caja` (sin decirlo, falso).
- **Sin Fudo:** se sacan `ventas_importar_excel` y sus piezas, `ventas_fudo_cargadas_hasta` y
  `reporte_ventas_sin_detalle`.
- **Código:** `src/lib/vender/` (ticket, pagos, cobro, catálogo, esquemas, consultas, escritura y
  los hooks). Las pantallas de entonces se reemplazaron con el frente nuevo (ver abajo).
- **Pruebas:** los puros de `src/lib/vender`, `tests/servicios/vender.base.test.ts`,
  `tests/servicios/caja-con-el-mostrador.base.test.ts`, `tests/rls/vender.base.test.ts` y
  `e2e/vender.spec.ts`.

### Pedido 102 (2026-11-20)

Migraciones aplicadas solo en `mantecatest`; falta pasarlas a la base de pruebas y a la real.

| Migración | Qué hace |
|---|---|
| `20261120120000_orden_de_los_tipos_de_venta` | Los tipos de venta se ordenan arrastrando; el orden vale también para Vender |
| `20261120130000_unidades_y_gramos_de_las_formas` | Cada forma dice cuánto es, en unidades (Docena = 12) o en gramos (Por cuarto = 250) |
| `20261120140000_cuenta_del_mostrador` | La docena variada y la venta por peso; la cuenta es la de `src/lib/vender/cuenta.ts` |
| `20261120150000_editar_ventas` | Editar una venta con motivo: `editada`, `motivo_edicion`, `editada_por`, `fecha_edicion` y `ventas_editar`; Caja ve las de los últimos 30 minutos |
| `20261120160000_descuento_en_el_cobro` | El descuento al cobrar, por porcentaje o por monto, con motivo |
| `20261217120000_costo_de_las_surtidas` | El costo de lo surtido: el promedio de las facturas con receta (pedido 226) |
| `20261120170000_facturas_surtidas` | El renglón surtido, `ventas_por_armar` y `ventas_armar` |
| `20261120180000_descuento_porcentaje` | El porcentaje del descuento, para mostrarlo |
| `20261120190000_ventas_por_empleado` | Ventas se filtra por quién la cobró, también en los totales |
| `20261120200000_precio_a_mano` | El precio a mano y el total final, con motivo (`precio_cambiado`) |

Los avisos de Inicio los cuenta `src/lib/inicio/ventasParaAvisar.ts`.

### Pedido 239 (2026-12-21)

| Migración | Qué hace |
|---|---|
| `20261221120000_corregir_sin_cambiar_lo_demas` | Al corregir, cada renglón que ya estaba conserva su precio, su precio de menú y su costo; `ventas_para_editar` trae lo guardado |
| `20261221130000_descartar_venta_sin_mandar` | `ventas_descartar_sin_mandar`: anota en Auditoría la venta que no se va a guardar |

La cola del equipo está en `src/lib/vender/cola.ts` (qué hacer con cada una) y `useCola.ts` (cuándo
se manda). Una acción del panel sin sesión la contesta la acción y no el proxy
(`src/lib/supabase/proxy.ts`), para que la pantalla no pierda lo escrito.

### El frente nuevo (2026-11-21)

Santiago pidió rehacer el frente desde cero, con la estética de bloques de `src/components/bento/`.
La lógica y las acciones no cambiaron.

- **Vender:** `Mostrador`, `Catalogo`, `Cuenta`, `LadoDeLaCuenta` (lo comparte el editor),
  `Balanza`, `Cobro`, `PartesDelCobro` y `SinMandar`.
- **Ventas:** `PiezasDeVentas` (filtros, tabla y tarjetas del celular), `Vuelto`,
  `[id]/PartesDeLaVenta` y `[id]/editar/EditorDeVenta`. El período usa `PildoraDePeriodo` y el
  calendario propio (`Periodo` y `Calendario`, en `src/components/bento/`).
- **Tipos de venta:** `ListaOrdenable`, `AccionesDeCanal` y `FormularioDeCanal`.
- **Pruebas:** los tests que miraban el frente anterior se borraron con él. Faltan los del frente
  nuevo y reescribir el e2e.

## Ideas de avisos (pedido 126)

Ofrecidas el 2026-11-26, sin elegir todavía:

1. Ventas anuladas hoy: cuántas y por cuánto, con quién las anuló.
2. Ayer no se cargó ninguna venta, si en los mismos días de las 4 semanas anteriores sí había.
3. Un mismo producto cobrado con precio a mano 3 veces o más en la semana (quizás conviene una promo en el menú).
4. Una persona con 5 descuentos o más en 7 días.
