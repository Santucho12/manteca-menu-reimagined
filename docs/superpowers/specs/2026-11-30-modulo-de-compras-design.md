# Compras vuelve a ser una sección (pedido 199)

Santiago, 2026-11-30: «Quiero simplificar y unificar caminos». Gastos deja de cargar mercadería y
aparece la sección Compras. Diseño aprobado en el chat («exacto»).

## Restricciones globales

- TDD: primero el test, verlo fallar, después el código. Tests sin mocks: lo que toca datos, contra
  `mantecatest`; lo puro, llamado directo.
- Largos: 20 líneas por función en `.ts`, 80 por componente en `.tsx`, 300 por archivo.
- Español rioplatense con voseo en pantalla; nombres en español.
- Plata en centavos enteros.
- Nada se borra: se anula, con motivo.
- La migración se aplica solo a `mantecatest`; pasarla a pruebas y a la real lo decide Santiago.
- Estética: skills `estetica-sistema` y `estetica-panel`, con las piezas bento que ya existen.

## Qué cambia

### Compras, en la barra lateral (grupo Mercadería)

- **Lista** (`/admin/compras`): las compras del mes, con flechas de mes y filtro por proveedor
  (`?proveedor=`). Cada fila muestra la fecha, el proveedor, la cantidad de artículos, el total y
  el pago: Pagada, Vence el…, Vencida o Anulada. Arriba, «Nueva compra».
- **Nueva compra** (`/admin/compras/nueva`):
  - Uno o más proveedores. De cada uno, solo sus materias primas asignadas («Qué le comprás»),
    con cantidad y precio; el precio arranca con el último pagado.
  - Cada proveedor lleva su pago: «Ya lo pagué» (medio y día: va a Pagados) o «Lo pago el…»
    (vencimiento: va a Próximos pagos y se paga desde Gastos). También los otros cargos.
  - Un proveedor no se repite en la misma carga.
  - Al guardar queda una compra por proveedor: todas o ninguna. Con una sola, se va a su ficha;
    con varias, a la lista.
  - `?proveedor=` arranca con ese proveedor elegido; `&forma=` le suma ese artículo.
- **Ficha** (`/admin/compras/[id]`):
  - Lo que se pidió, los otros cargos, el total y el pago, con enlace al gasto o al pago
    pendiente.
  - «Mandar por WhatsApp» y «Copiar pedido».
  - «Editar», que corrige lo que vino como en el pedido 190.
  - «Anular», que anula la compra con su gasto o su por pagar.
- **Editar** (`/admin/compras/[id]/editar`): la pantalla de Editar lo que vino, mudada desde
  Gastos.

### Gastos deja de cargar mercadería

- Cargar gasto vuelve a ser solo para gastos: se van «¿Qué cargás?», la compra con artículos y la
  de solo el total.
- Se van de Gastos:
  - `/admin/gastos/mercaderia`, la carga con lo que vino y «Recibir».
  - «Agregar qué vino» (`/admin/gastos/[id]/que-vino`).
  - «Editar lo que vino» (`/admin/gastos/lo-que-vino/[compra]`), que pasa a Compras.
- Mercadería no se ofrece al cargar ni al editar un gasto, un fijo o algo por pagar. Lo que ya es
  de Mercadería la conserva.
- La caja sigue anotando la mercadería que paga en efectivo en el turno, porque esa plata sale de
  la caja. Queda sin detalle de artículos. Para clasificar sigue ofreciendo Mercadería: es plata
  de la caja.
- Las compras siguen apareciendo en Pagados y en Próximos pagos, y se pagan desde ahí.
- La ficha del gasto de una compra muestra lo que vino, con «Ver la compra». La ventana de pago
  lleva a editar la compra.

### Los demás caminos llevan a Compras

- **Ficha del proveedor:**
  - «Armar pedido» pasa a ser «Nueva compra», con el proveedor elegido.
  - «Ver sus compras» se sacó después, a pedido de Santiago: la lista se filtra en Compras.
  - Se va «Pedidos sin recibir».
- **Ficha del insumo, en Materia prima:** junto a cada proveedor que lo vende, «Pedir», que abre la
  compra nueva con ese proveedor y ese artículo.
- **Rutas viejas:** `/admin/proveedores/[id]/pedido` lleva a la compra nueva con el proveedor, y
  `/admin/gastos/compra/[id]` lleva a la ficha de la compra.
- **Avisos de Inicio:**
  - Se van «pedido sin recibir» y «pagos de mercadería sin lo que vino».
  - «Llegó incompleto» y «Te deben» llevan a Compras.

## Base

- `compras_cargar_varias(datos jsonb) returns uuid[]`, `security definer`, solo admin:
  - Recorre `datos -> 'compras'` y llama a `compras_recibir` con cada una, sin pedido. Cada compra
    lleva su clave, así que el doble envío no duplica.
  - Lo cargado queda como lo pedido (`cantidad_pedida = cantidad`): si después se edita a menos,
    avisa «llegó incompleto».
  - Sin compras: `PU317`. Si una falla, no queda ninguna.
- `compras_pedir`, `compras_cambiar_pedido` y `compras_desde_gasto` quedan sin uso desde la
  aplicación. No se borran ahora.

## Fuera de alcance

- Los pedidos sin recibir que ya existen en `mantecatest`: son datos de prueba.
- Stock y producción.
