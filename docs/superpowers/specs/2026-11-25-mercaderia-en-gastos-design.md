# La mercadería en Gastos (pedido 118)

Acordado con Santiago en el chat, el 2026-11-24 y el 25: es la propuesta 3 de la revisión de cómo
se relacionan los módulos. Parte de lo que hacen hoy `docs/modulos/04-gastos.md` y
`12-compras.md` (pedido 96), con los cambios del pedido 114 (lo que se le compra a cada
proveedor se carga en su ficha).

## Qué

Una compra de mercadería se registra una sola vez, como lo que es en plata: un gasto de
Mercadería. **Lo que vino** (los artículos: forma de compra, cantidad y precio, más otros
cargos) es una parte opcional de ese gasto, al cargarlo o después, y actualiza lo que cuesta
cada insumo. Compras deja de ser una sección.

Hoy la misma compra entra por tres caminos que no hacen lo mismo:

- Compras → Cargar compra: genera su gasto y actualiza los precios.
- Gastos → Mercadería: cuenta en el resultado, no actualiza ningún precio y después no se puede
  pasar a compra (`compras_desde_gasto` solo acepta gastos «Sin clasificar» de un cierre).
- Lo que pagó la caja: desde el pedido 105 llega con su categoría y nunca a «Para clasificar»,
  así que tampoco se puede pasar a compra. Un insumo pagado con la caja nunca actualiza su
  costo.

## Decisiones de Santiago

| Tema | Decisión |
|---|---|
| Hacerla | La 3 completa, después de commitear lo que había en `dev` (2026-11-25) |
| La sección Compras | Desaparece de la barra (2026-11-25) |
| La lista | En Gastos, con «Solo la mercadería» en el tipo de gasto, al lado de los fijos y los de caja |
| El pedido por WhatsApp | Queda guardado, en la ficha del proveedor, con «Recibir» (2026-11-25) |
| Mercadería sin detalle | Se sigue pudiendo cargar |

## Decisiones de diseño (se confirman con el OK de este diseño)

| Tema | Decisión |
|---|---|
| Cómo se reconoce la Mercadería | Por una marca de su categoría (`es_mercaderia`), no por el nombre. Hoy la base y la pantalla la buscan por «Mercadería», así que si el admin la renombra, la compra deja de andar. Se puede renombrar; no se desactiva |
| El formulario | Cargar gasto no cambia. Al elegir Mercadería, el aviso de hoy («no cambia el precio de ningún insumo») pasa a ser el botón «Cargar con lo que vino». Ese botón abre el formulario con detalle, que es el de Compras movido a Gastos, con la fecha y el proveedor ya puestos. Se reusa un formulario que ya anda, en lugar de sumarle un bloque al de Gastos, que es el que tiene más estados |
| Agregar el detalle después | «Agregar qué vino» en la ficha de todo gasto de Mercadería sin detalle y sin anular: el que se cargó a mano, el de la caja (anotado en el turno o del cierre) y el pago de algo que estaba por pagar. El monto no cambia: lo que los artículos no llegan a sumar va a otros cargos, y si lo pasan, no se guarda (como hoy) |
| Lo por pagar | Se detalla al cargarlo, con «Todavía no» en el formulario con detalle. Uno que se cargó sin detalle lo suma cuando se paga, en el gasto del pago |
| Sacar el detalle | «Sacar lo que vino», con motivo: el gasto queda, como Mercadería sin detalle, y cada insumo vuelve al precio anterior. Es la forma de corregir un detalle: se saca y se carga de nuevo |
| Anular | Anular el gasto anula su detalle. Si era algo por pagar que ya se pagó, la misma ventana anula el pago y lo por pagar, con un solo motivo. El gasto de la caja se sigue anulando desde la caja |
| El gasto de la caja | Al sacarle el detalle queda en Mercadería; ya no vuelve a «Sin clasificar» |
| Para clasificar | Queda solo para lo viejo, sin «Es una compra»: se elige la categoría y, si es Mercadería, el detalle se agrega desde el gasto |
| La ficha del proveedor | Suma «Armar pedido» y los pedidos sin recibir (con «Recibir» y «Anular pedido»). El bloque «Compras» se va: lo que se le compró ya está en «Lo pagado», con una marca en lo que tiene detalle |
| La ficha del insumo | Sus últimas compras llevan al gasto |
| Los nombres | En pantalla, «Lo que vino» y «artículos» (pedido 110). La base sigue diciendo compras y renglones |

## Una regla que cambia (decide Santiago)

`CLAUDE.md` dice: «La regla de `PROPUESTA.md` de que las compras no son gastos vale desde que
exista el módulo Compras». La skill `pre-finish` dice: «Cuando exista el módulo Compras, deja de
ser un gasto». Desde el pedido 96 la compra ya genera su gasto. Con este pedido queda escrito:
**la compra de mercadería es un gasto de Mercadería, con su detalle, y deja de serlo recién
cuando exista Stock**, porque ahí el costo entra con lo que se vende. Esas dos líneas se cambian
con el OK de Santiago. `PROPUESTA.md` no se toca: es del cliente.

## Reglas

1. El resultado no cambia: la mercadería cuenta el día que se paga, como hoy.
2. Lo que cuesta un insumo no cambia de regla: la última compra con detalle y sin anular o, si
   no hay, el precio de referencia.
3. A un gasto con detalle no se le cambia el monto (`PG212`), porque sale de los artículos y los
   otros cargos. Para cambiarlo, se saca el detalle o se anula el gasto.
4. La misma carga mandada dos veces no se duplica: cada formulario lleva su clave, como hoy.
5. Nada se borra: el detalle se anula con motivo, y todo queda en Auditoría.
6. Solo el admin. Caja anota sus gastos como hoy y nunca ve ni carga un detalle.

## Base: `20261125120000_mercaderia_en_gastos`

- **La marca:** `categorias_de_gasto.es_mercaderia boolean not null default false`, con un índice
  único por local entre las marcadas. Se marca la «Mercadería» que ya tiene cada local.
  `reglas_de_categorias_de_gasto` no deja desactivar la marcada (`PG213`). La siembra de
  categorías (la de la migración de Gastos y la de los locales de ejemplo y de prueba) la crea
  marcada. `compras_mercaderia(local)` reemplaza a `compras_categoria(local, 'Mercadería')`.
- **`compras_desde_gasto(datos)`:** acepta cualquier gasto del local que no esté anulado, que no
  tenga detalle y que sea de Mercadería (o «Sin clasificar», lo viejo, que pasa a Mercadería),
  sea de la caja, cargado a mano o el pago de algo por pagar. Lo demás sigue igual: el monto no
  cambia, la diferencia va a otros cargos, `PU307` si los artículos lo pasan y `PU312` si el
  gasto no se puede detallar.
- **`compras_anular(la_compra, motivo, solo_el_detalle boolean default false)`:**
  - solo el detalle: anula la compra y la desata de su gasto o su por pagar, que quedan como
    Mercadería sin detalle;
  - todo: además anula el gasto (el que generó o el que se detalló), lo por pagar y, si ya se
    pagó, el pago. A un gasto de la caja no lo anula: devuelve `PC306`, porque se anula desde la
    caja;
  - un gasto de la caja nunca vuelve a «Sin clasificar».
- **Permisos:** `compras_anular` cambia de firma. Se revoca la vieja y la nueva se otorga a
  `authenticated`; adentro sigue exigiendo admin (`PU300`).
- La reversa va en `supabase/reversas/`, con `schema.sql` y los tipos al día.

## Servidor

- `detalleDelGasto(cliente, gastoId)`: la compra del gasto (o la de su por pagar) con sus
  artículos, sus otros cargos y su total. Sin detalle, `null`.
- La lista de Gastos suma el tipo `mercaderia` (la categoría marcada) y la marca «Con detalle»
  por fila; el resumen por categoría, igual.
- `pedidosDelProveedor(cliente, proveedorId)`: los pedidos sin recibir y sin anular.
- `recibirCompra`, `pedirCompra`, `compraDesdeGasto` y `anularCompra` (con `soloElDetalle`)
  quedan en `src/lib/compras/` y sus acciones pasan a Gastos y a Proveedores. Se borran
  `listarCompras`, los filtros de la lista y lo que solo ella usaba.

## Pantallas

| Hoy | Pasa a |
|---|---|
| «Compras» en la barra | Se va. El grupo «Mercadería» queda con Proveedores y Materia prima |
| `/admin/compras` (la lista) | Se va: Gastos con «Solo la mercadería» |
| `/admin/compras/nueva` | `/admin/gastos/mercaderia`: «Cargar con lo que vino» |
| `/admin/compras/pedido` | `/admin/proveedores/[id]/pedido`: «Armar pedido» |
| `/admin/compras/[id]` | La ficha del gasto muestra lo que vino. Un pedido sin recibir está en la ficha del proveedor |
| `/admin/compras/desde-gasto/[gasto]` | `/admin/gastos/[id]/que-vino`: «Agregar qué vino» |
| «Es una compra» en Para clasificar | Se va |

Además:

- en Cargar gasto, con Mercadería, el aviso pasa a ser «Cargar con lo que vino»;
- la ficha del gasto suma «Lo que vino» (los artículos, los otros cargos y el total), «Agregar
  qué vino» y «Sacar lo que vino», y su «Anular» explica qué más anula;
- Pagados suma «Solo la mercadería» en el tipo de gasto y la marca «Con detalle»;
- la ficha del proveedor suma «Armar pedido» y «Pedidos sin recibir», y pierde el bloque
  «Compras»;
- Auditoría lleva una compra a su gasto, y un pedido a la ficha del proveedor;
- la ayuda de Compras se va, y se ponen al día las de Gastos y Proveedores.

Con la estética de `estetica-sistema` y `estetica-panel`, como el resto del panel.

## Pruebas

- **Base:**
  - `tests/reglas/compras.base.test.ts`:
    - agregar el detalle a un gasto cargado a mano, a uno de la caja (anotado en el turno y del
      cierre) y al pago de algo por pagar;
    - sacar el detalle deja el gasto y devuelve el precio anterior;
    - anular todo lo que estaba por pagar y ya se pagó;
    - `PG213`, y que la Mercadería renombrada siga andando.
  - `tests/rls/compras.base.test.ts`: la firma nueva.
  - Las tres de `tests/verificacion/` que tocan compras, puestas al día.
- **Servicios:** el detalle del gasto, la lista con el tipo y la marca, los pedidos del
  proveedor.
- **Puros:** el tipo de gasto, los enlaces de Auditoría y de las fichas, la barra sin Compras y
  las ayudas.
- **En vivo:** `e2e/compras.spec.ts` pasa a ser `e2e/mercaderia.spec.ts`:
  - cargar con lo que vino;
  - agregar qué vino a un gasto de la caja y sacarlo;
  - armar un pedido desde el proveedor y recibirlo;
  - caja e invitado no entran.

## Documentos

`docs/modulos/04-gastos.md` (la sección nueva), `12-compras.md` (dice que pasó a Gastos y adónde
fue cada cosa), `03-proveedores.md`, `10-materia-prima.md` y `docs/producto.md`. Con el OK de
Santiago, también `CLAUDE.md` y `pre-finish`.

## Restricciones globales

- TDD: cada test se escribe antes que su código y se lo ve fallar. Código escrito antes que su
  test se borra y se rehace desde el test. En el historial, el `test:` va antes que el `feat:`.
- Tests reales, sin mocks: nada de `vi.mock`, `vi.fn` como reemplazo, `page.route` ni clientes
  falsos. Lo que toca datos va en `*.base.test.ts` contra `mantecatest`; el cálculo puro, en
  `*.test.ts` sin base. Cada test siembra y limpia lo suyo. La fecha de hoy entra como
  parámetro.
- Largo: 20 líneas por función en `.ts`, 80 por componente en `.tsx` y 300 por archivo, sin
  contar blancos ni comentarios. La lógica no vive en los `.tsx`. La regla de ESLint no se
  apaga.
- Español en nombres, base, comentarios y mensajes; voseo en pantalla.
- Plata en centavos enteros (`bigint`, `_centavos`).
- Cada operación con la sesión del usuario y RLS. Solo el admin activo de su local. Nada para
  `anon`. Ningún `delete`: se anula con motivo.
- Toda escritura deja auditoría por el trigger genérico.
- La migración, con su reversa, `schema.sql`, los tipos y los tests de RLS. Se aplica solo a
  `mantecatest`, después de mirar que no choque con otra sesión. Pasarla a la base de pruebas y
  a la real queda para cuando Santiago tenga su computadora.
- Sin `git push`. Cada archivo con su ruta y commits chicos.
- Hecho = `npm run verificar` y `npm run e2e` enteros en verde. Mientras se construye, cada
  tarea corre solo sus tests y `npm run tipos`. Si Santiago sigue pidiendo no correr el e2e, el
  pedido queda en Pendientes con esa nota.
- Decide Santiago: aplicar a la real, publicar, toda excepción y el cambio de la regla de
  `CLAUDE.md`.
