# Compras

Módulo 5 de `PROPUESTA.md`, sin stock. Santiago lo suma junto con Materia prima y Costos el
2026-11-19 (pedido 96), como excepción a "lo de la segunda fase no se construye por
adelantado". Lo que sigue lo definió Claude con su OK ("lo que creas mejor").

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo. La parte
técnica está en `docs/superpowers/specs/2026-11-19-costos-y-compras-design.md`.

**Desde el pedido 118 (Santiago, 2026-11-25) Compras no es una sección del panel.** Una compra
de mercadería es un gasto de Mercadería, y lo que vino (los artículos y otros cargos) es una
parte opcional de ese gasto. Desde el pedido 199 las compras se cargan en la sección Compras, a
uno o más proveedores, y los demás caminos llevan ahí. En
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
son los de la caja. Los otros cargos se escriben y, si lo que vino no da lo que pagó la caja, se
dice qué pasó con la diferencia (pedido 190). Lo viejo que quedó «Sin clasificar» se clasifica primero; ya no
existe «Es una compra».

## Pantallas

Compras vuelve a ser una sección, en el grupo Mercadería de la barra lateral (Santiago,
2026-11-30, pedido 199; entre los pedidos 118 y 199 se cargaba en Gastos).

### Compras (`/admin/compras`)

Las compras del mes, con flechas de mes y filtro por proveedor. Cada fila muestra la fecha, el
proveedor, la cantidad de artículos, el total y el pago: Pagada, cuándo vence, Vencido o Anulada.
Si todavía falta pagar algo (se pagó en parte, o vino de más y se paga después), dice «Pagada en
parte», en naranja, como su ficha; en el celular, en el detalle de la tarjeta (Santiago, 2026-12-20,
pedido 237). Una compra editada aparece una vez, como quedó. Arriba, «Nueva compra».

### Nueva compra (`/admin/compras/nueva`)

- Uno o más proveedores. De cada uno, solo sus materias primas asignadas, con cantidad y precio;
  el precio arranca con el último pagado. Cambiar de proveedor vacía sus artículos.
- Cada proveedor lleva su pago: «Ya lo pagué», con medio y día, va a Pagados; «Lo pago el…», con
  su fecha, va a Próximos pagos y se paga desde Gastos. El pago arranca sin elegir. También los
  otros cargos. La factura no se pide: al pedir todavía no hay.
- Un proveedor no se repite en la misma carga.
- Si con el proveedor elegido hay saldo a favor por notas de crédito, lo avisa; ya pagada, se escribe
  cuánto de ese saldo se usó (pedidos 203 y 241).
- Al elegir o cambiar un artículo se pone su precio; si no se conoce, queda vacío para escribirlo. Un
  precio vacío se avisa: lo bonificado se escribe, $0 (pedido 241).
- Al guardar queda una compra por proveedor: todas o ninguna. Con una sola se va a su ficha; con
  varias, a la lista.
- `?proveedor=` arranca con ese proveedor (desde su ficha); `&forma=`, también con ese artículo
  (desde Materia prima).

### La ficha (`/admin/compras/[id]`)

- Lo que se pidió, los otros cargos y el total.
- El pago, con enlace al gasto o a la ventana de pago de Gastos. Pagada, dice cuánto se pagó y cuánto
  de eso fue con saldo a favor; si se pagó en partes, suma cada pago y dice cuánto falta (pedido 235).
- «Mandar el pedido», por WhatsApp o copiado.
- «Editar», que corrige lo que vino como en el pedido 190.
- «Anular», que anula la compra con su gasto o su por pagar y, si ya se pagó, el pago.
- «Volver a pedir» (pedido 203): una compra nueva con el mismo proveedor y lo que se le pidió, al
  precio de hoy (`?repetir=`). Lo que ese proveedor ya no vende no se repite.

### Editar (`/admin/compras/[id]/editar`)

La pantalla de Editar lo que vino (pedido 190), mudada desde Gastos. Acá se anota la factura, que
llega con la mercadería (`compras_editar` la toma si viene; si no, queda la que tenía:
`20261130180000_factura_al_editar.sql`). Al guardar se va a la compra
nueva, que reemplaza a la anterior, o a la ventana de pago si se venía de ahí.

### En otras pantallas

- **Proveedores:** la ficha ofrece «Nueva compra», con el proveedor elegido; sus compras se
  ven en Compras, con el filtro por proveedor. «Armar pedido» lleva a la compra nueva, y «Pedidos sin recibir» se fue.
- **Materia prima:** junto a cada proveedor que vende una forma, «Pedir», que arranca la compra
  con ese proveedor y ese artículo.
- **Gastos:** las compras siguen en Pagados (pintadas de turquesa) y en Próximos pagos, y se pagan
  desde ahí. Cargar gasto ya no ofrece Mercadería: se fueron «¿Qué cargás?», la carga con lo que
  vino, «Agregar qué vino» y «Recibir». La ficha del gasto de una compra muestra lo que vino con
  «Editar la compra», que vuelve al gasto (pedido 232). La caja sigue anotando la mercadería que paga en efectivo en el turno, sin
  detalle.
- **Inicio:** se fueron los avisos de pedido sin recibir y de pagos de mercadería sin lo que
  vino. «Llegó incompleto» y «Te deben» llevan a Compras.

## Reglas

1. Nada se borra: una compra se anula, con motivo.
2. Anular el gasto anula lo que vino, lo por pagar y, si ya se pagó, el pago, con un solo
   motivo; los insumos vuelven al precio de la compra anterior (pedido 118).
3. Lo que vino no se saca del gasto: se edita (Santiago, 2026-11-30, pedido 195; antes «Sacar lo
   que vino» anulaba solo el detalle, y la base todavía lo permite, sin botón). Un gasto de la
   caja se anula desde la caja: acá solo se le edita lo que vino.
4. Un pedido sin recibir se anula sin tocar nada más.
5. Lo que vino se edita (pedido 190; antes se sacaba y se cargaba de nuevo): la versión anterior
   queda anulada, «Se corrigió lo que vino», y la nueva toma su lugar. Por pagar, si vino más, lo que se
   debe sube a lo que vino; si vino menos, lo que se debe queda como dice la factura y la
   diferencia se carga como nota de crédito, a favor del proveedor (Santiago, 2026-12-18, pedido 229). Ya pagada, lo pagado no cambia solo: si no da lo mismo, se elige qué
   pasó con la diferencia. Vino de menos: «Me deben el dinero o mercadería» (queda a favor en esa
   compra, con un aviso en Inicio, hasta que lo traen o lo devuelven; pedido 197), «Me devolvieron
   el dinero» (lo pagado baja) o «No lo recupero» (queda como pérdida).
   Vino de más: «Lo pago después» (un por pagar aparte, a ese proveedor) o «Ya se lo pagué» (lo
   pagado sube). Lo que pagó la caja no se corrige desde acá. A un gasto con detalle no se le
   cambia el monto a mano.
   La nota de crédito sigue a su compra (pedido 233): no paga esa misma compra, se vuelve a calcular
   al editarla, esté pagada o no, y se anula con ella. Si ya se usó en otro pago no se puede sacar ni
   achicar: primero se anula ese pago.
   Desde el pedido 241 (Santiago, 2026-12-21): con el mismo total, corregir no cambia lo pagado ni la
   nota, que conserva su fecha y su número. Pagada en parte, lo que falta sigue solo al total nuevo.
   Ya pagada y vino menos, además de la nota se puede elegir «Lo cargué mal: pagué solo lo que vino»,
   que corrige lo pagado. La factura que llega después se anota también en Gastos. Anular el pago de
   una parte no cambia lo que se debe en total. El proveedor de una compra no se cambia desde su
   gasto. Por pagar y con nota, Compras dice que se debe la factura, igual que Gastos.
6. El precio unitario de cada renglón es mayor que cero, salvo una bonificación: se escribe 0, y no
   cambia el precio del insumo. Vacío no se acepta (pedido 241).
7. La misma carga mandada dos veces no la duplica.
8. Cada alta, recepción y anulación queda en la auditoría.

## Fuera de alcance

Stock y su recepción, pagos parciales o a cuenta, pagar varias facturas con un solo pago,
adjuntar la foto de la factura, el costo de lo vendido calculado con stock, y descontar en la
próxima factura lo pagado de más (necesita una cuenta corriente con el proveedor; pedido 190).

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

## Editar lo que vino (pedido 190)

- Base: `supabase/migrations/20261130140000_editar_lo_que_vino.sql`. `compras.diferencia`
  (`a_favor` | `perdida`) y `gastos_por_pagar.diferencia_de` (el pago al que le quedó algo por
  pagar aparte; sin clave foránea, para que PostgREST no vea dos caminos entre gastos y lo por
  pagar). `compras_editar(datos)` anula la versión anterior y crea la nueva con el mismo proveedor,
  día, factura, gasto, por pagar y fecha de carga; conserva lo pedido de cada artículo (lo pedido
  que se saca queda en cero) y vuelve a calcular lo por pagar aparte que no se pagó.
  `compras_desde_gasto` toma los otros cargos escritos y la misma diferencia, y no detalla el pago
  de lo que quedó por pagar aparte. Errores `PU313` a `PU316`. Aplicada y con su reversa probada
  solo en mantecatest.
- Servidor: `src/lib/compras/edicion.ts` (`compraParaEditar`, `adondeVolver`),
  `src/lib/compras/diferencia.ts` (el saldo, las opciones y lo que se muestra) y `editarLoQueVino`
  en `escritura.ts`.
- Pantallas: `gastos/lo-que-vino/[compra]` y `mercaderia/LaDiferencia.tsx`; la ficha del gasto,
  lo por pagar de una compra y la ventana de pago llevan a editar.

## Compras vuelve a ser una sección (pedido 199)

- Base: `supabase/migrations/20261130160000_compras_varias.sql`.
  - `compras_cargar_varias(datos)` recorre `datos.compras` y llama a `compras_recibir` con
    cada una, sin pedido: todas o ninguna, cada una con su clave.
  - Lo cargado queda como lo pedido (`cantidad_pedida = cantidad`): si después se edita a menos,
    avisa «llegó incompleto».
  - Sin compras, `PU317`.
  - Aplicada y con su reversa probada solo en mantecatest.
- `compras_pedir`, `compras_cambiar_pedido` y `compras_desde_gasto` quedaron sin uso desde la
  aplicación.
- Servidor:
  - `esquemaCompras` y `comprasParaLaBase`, en `esquemas.ts`;
  - `cargarCompras`;
  - `listarCompras` y `estadoDelPago`;
  - `nueva.ts`, con la compra nueva, el total, adónde ir al guardar y los filtros de la lista.
- Pantallas en `src/app/admin/(panel)/compras/`. Las flechas del mes (`MesDeLaLista`) las
  comparten Pagados y Compras.

## Con más color (Santiago, 2026-11-30, pedido 200)

Arriba de la lista, cuatro números del mes con la tarjeta de Costos: Comprado (turquesa, como la
mercadería en Gastos), Pagado (verde), Por pagar (naranja; pasa a Vencido, en rojo, si algo ya
venció) y Compras. Lo anulado no suma. Lo que falta de una compra pagada en parte suma en Por
pagar, o en Vencido si ya venció, y no en Pagado, como en Próximos pagos (pedido 237). La lista lo
lee de todas las compras juntas (`loQueFalta.ts`): una lectura por nivel de lo que quedó por pagar,
con los ids de a 100. Cada proveedor lleva su inicial en un color que no cambia.
Se probaron y se descartaron un bloque «Por proveedor» y la tarjeta de Inicio (Santiago, 2026-11-30).
