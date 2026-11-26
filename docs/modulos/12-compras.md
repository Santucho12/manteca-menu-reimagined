# Compras

Módulo 5 de `PROPUESTA.md`, sin stock. Santiago lo suma junto con Materia prima y Costos el
2026-11-19 (pedido 96), como excepción a "lo de la segunda fase no se construye por
adelantado". Lo que sigue lo definió Claude con su OK ("lo que creas mejor").

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo. La parte
técnica está en `docs/superpowers/specs/2026-11-19-costos-y-compras-design.md`.

**Desde el pedido 118 (Santiago, 2026-11-25) Compras no es una sección del panel.** Una compra
de mercadería es un gasto de Mercadería, y lo que vino (los artículos y otros cargos) es una
parte opcional de ese gasto: se carga con «Cargar con lo que vino», desde Cargar gasto, o se le
agrega después con «Agregar qué vino». Los pedidos se arman desde la ficha del proveedor. En
pantalla se dice «lo que vino» y «artículos»; la base sigue diciendo compras y renglones. El
diseño está en `docs/superpowers/specs/2026-11-25-mercaderia-en-gastos-design.md`, y cómo se ve
desde Gastos, en `04-gastos.md`.

## Para qué

Registrar la mercadería que entra con lo que realmente llegó y a qué precio, para que los
costos se actualicen solos y lo pagado o lo debido a cada proveedor quede a la vista.

## Quién lo usa

Solo Admin. Caja sigue anotando en su cierre lo que pagó con la caja (ver "Pagada con la
caja").

## El recorrido

1. **Pedido** (opcional): se arma con el proveedor, los insumos y las cantidades, con el
   último precio de cada uno. "Mandar por WhatsApp" abre el chat del proveedor con el pedido
   escrito. Queda "Pedida".
2. **Recepción:** se carga lo que llegó de verdad, cantidad y precio de cada renglón,
   partiendo del pedido o de cero. Si pediste harina, azúcar y levadura y no vino la
   levadura, se recibe sin ella. Lo que no llegó no queda pendiente: se pide de nuevo.
3. **Factura y pago:** el número de factura, opcional; si se pagó, con qué y cuándo, o si
   queda por pagar, con su vencimiento.

Una compra se puede cargar directo recibida, sin pedido, que es lo más común.

## Datos de una compra recibida

| Dato | Detalle |
|---|---|
| Proveedor | Obligatorio |
| Fecha | El día que llegó. Por defecto hoy, no futura |
| Renglones | Forma de compra (insumo, cómo se compra y contenido), cantidad y precio unitario pagado |
| Otros cargos | Flete, percepciones, redondeos: un monto que suma al total y no al costo de los insumos |
| Total | Suma de los renglones más los otros cargos. Lo calcula el sistema |
| Factura | Número, opcional |
| Pago | Pagada (medio y fecha) o por pagar (vencimiento) |

El precio que se carga es **el que se pagó**, con impuestos incluidos. Es un supuesto: si
Manteca es responsable inscripto, el contador puede pedir que el costo vaya sin IVA, y se
ajusta cuando se sepa.

## La compra y los gastos

Una compra no se carga también como gasto: **la compra genera su gasto**, en la categoría
Mercadería, con el proveedor y el total, marcado "Compra" y con enlace a ella.

- Pagada: genera un gasto pagado, que cuenta en el resultado el día del pago.
- Por pagar: genera un por pagar en Gastos, que se paga desde Próximos pagos como cualquier
  otro y cuenta el día que se paga.

Así el resultado del mes, lo pagado y lo por pagar de cada proveedor y los Próximos pagos
siguen saliendo de un solo lugar. La compra cuenta en el resultado el día que se paga, igual
que hoy la mercadería; no se resta "a medida que se venden los productos": eso necesita
stock.

Se puede seguir cargando un gasto de Mercadería a mano, para lo que no vale la pena detallar.
Ese gasto cuenta en el resultado, pero no cambia ningún precio, y el formulario lo dice.

## Pagada con la caja

Caja no carga lo que vino: anota en el turno o en su cierre lo que pagó, con su categoría. Si
es Mercadería, el admin le agrega lo que vino desde la ficha del gasto, con **«Agregar qué
vino»** (pedido 118). El detalle queda unido a ese gasto, sin generar otro: el monto y el medio
son los de la caja. Si los artículos no llegan al monto, la diferencia va a otros cargos; si lo
pasan, no se puede guardar. Lo viejo que quedó «Sin clasificar» se clasifica primero; ya no
existe «Es una compra».

## Pantallas

Desde el pedido 118 no hay lista ni ficha de compras: la lista es Gastos con «Solo la
mercadería», y lo que vino se ve en la ficha de su gasto.

### Cargar con lo que vino (`/admin/gastos/mercaderia`)

Proveedor, día que llegó, factura, los artículos (qué llegó, cantidad y precio de cada una, con
impuestos), otros cargos y el pago: ya pagada o queda por pagar. Se abre desde el aviso de
Cargar gasto al elegir Mercadería, con el proveedor y la fecha ya puestos, o con «Recibir» de un
pedido, con lo pedido.

### Agregar qué vino (`/admin/gastos/[id]/que-vino`)

El mismo detalle sobre un gasto de Mercadería que ya existe, sin cambiar su monto.

### La ficha del gasto

Muestra lo que vino, con «Sacar lo que vino»; si no tiene, «Agregar qué vino».

### Armar pedido (`/admin/proveedores/[id]/pedido`)

Lo que se le pide a ese proveedor. Queda en su ficha, en «Pedidos sin recibir», con «Mandar por
WhatsApp», «Recibir» y «Anular pedido».

### En otras pantallas

- **Proveedores:** la ficha suma «Armar pedido», los pedidos sin recibir y lo que se le compra
  (sus formas de compra, pedido 114).
- **Materia prima:** la ficha del insumo muestra el último precio pagado a cada proveedor, y
  sus últimas compras llevan a su gasto.
- **Gastos:** «Solo la mercadería» en el tipo de gasto, con «Con detalle» en la que tiene lo
  que vino. Un enlace viejo a una compra (`/admin/gastos/compra/[id]`) lleva a su gasto o, si
  es un pedido, a su proveedor.

## Reglas

1. Nada se borra: una compra se anula, con motivo.
2. Anular el gasto anula lo que vino, lo por pagar y, si ya se pagó, el pago, con un solo
   motivo; los insumos vuelven al precio de la compra anterior (pedido 118).
3. «Sacar lo que vino» anula solo el detalle: el gasto queda como Mercadería sin detalle. Un
   gasto de la caja se anula desde la caja: acá solo se le saca lo que vino, y ya no vuelve a
   Para clasificar (pedido 118).
4. Un pedido sin recibir se anula sin tocar nada más.
5. Lo que vino no se edita: se saca y se carga de nuevo. A un gasto con detalle no se le cambia
   el monto. Así el precio de los insumos nunca cambia por debajo.
6. El precio unitario de cada renglón es mayor que cero, salvo una bonificación (un renglón a
   $0, que no cambia el precio del insumo).
7. La misma carga mandada dos veces no la duplica.
8. Cada alta, recepción y anulación queda en la auditoría.

## Fuera de alcance

Stock y su recepción, pagos parciales o a cuenta, pagar varias facturas con un solo pago,
adjuntar la foto de la factura, y el costo de lo vendido calculado con stock.

## Parte técnica (pedido 96)

- Base: `supabase/migrations/20261119160000_compras.sql`. Tablas `compras` y
  `renglones_de_compra`, que se leen solo como admin activo de su local y se escriben solo con
  funciones: `compras_recibir` (compra directa o recepción de un pedido, con su gasto pagado o
  su por pagar), `compras_pedir`, `compras_desde_gasto` (sobre un gasto de caja "Sin
  clasificar") y `compras_anular`. Errores `PU300` a `PU312`. La clave de carga hace que el
  doble envío no duplique.
- `gastos.compra_id` y `gastos_por_pagar.compra_id` llevan a la compra. `reglas_de_gastos`
  suma una salida (`manteca.desde_compras`) para devolver un gasto de caja a "Sin clasificar"
  al anular su compra.
- `costo_de_insumos()` toma el último renglón con precio de una compra recibida y no anulada
  (por fecha de la compra y después por carga) y, si no hay, la referencia.
- Servidor en `src/lib/compras/`; pantallas en `src/app/admin/(panel)/compras/` (lista,
  `nueva`, `pedido`, `[id]`, `desde-gasto/[gasto]`). Suma a Gastos el enlace "Es una compra"
  y el aviso de la Mercadería a mano; a Proveedores, sus compras; a Materia prima, el último
  precio pagado de cada forma de compra.

## Parte técnica (pedido 118)

- Base: `supabase/migrations/20261125120000_mercaderia_en_gastos.sql`. La marca
  `categorias_de_gasto.es_mercaderia` (una por local, no se desactiva: `PG213`) y
  `compras_mercaderia(local)` reconocen la Mercadería sin depender del nombre.
  `compras_desde_gasto` acepta cualquier gasto de Mercadería (o «Sin clasificar», lo viejo) sin
  detalle y sin anular: cargado a mano, de la caja o el pago de algo por pagar (`PU312` si no se
  puede). `compras_anular(la_compra, motivo, solo_el_detalle)`: con `solo_el_detalle` desata la
  compra de su gasto o su por pagar; sin él anula también el gasto, lo por pagar y el pago, salvo
  el gasto de la caja (`PC306`).
- Servidor en `src/lib/compras/`: `detalleDelGasto`, `pedidosDelProveedor`, `compraParaIr` y
  `destinoDeLaCompra`. Se borraron la lista de compras y sus filtros (`listarCompras`,
  `comprasDelProveedor`, `tablero.ts`).
- Pantallas: `src/app/admin/(panel)/gastos/mercaderia/` (el formulario con detalle y sus
  acciones), `gastos/[id]/que-vino`, `gastos/compra/[id]` (lleva a donde se ve la compra) y
  `proveedores/[id]/pedido`. Se borró `src/app/admin/(panel)/compras/` y su lugar en la barra.

## Cambiar un pedido (pedido 124)

- Un pedido sin recibir se puede cambiar: el anterior queda anulado con el motivo «Se cambió el
  pedido» y se crea el nuevo en la misma transacción, con la fecha de creación del original, así
  el aviso de pedido atrasado no vuelve a empezar. Nada se borra.
- Base: `supabase/migrations/20261126120000_cambiar_pedido.sql`, función
  `compras_cambiar_pedido(datos)` (solo admin; `PU306` si el pedido no está pendiente o es de otro
  proveedor; las demás reglas, las de `compras_pedir`; la clave evita duplicar).
