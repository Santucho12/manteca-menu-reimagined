# Materia prima

Módulo 3 de `PROPUESTA.md`, sin stock. Santiago lo suma junto con Costos y Compras el
2026-11-19 (pedido 94), como excepción a "lo de la segunda fase no se construye por
adelantado". Lo que sigue lo definió Claude con su OK ("lo que creas mejor").

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo. La parte
técnica está en `docs/superpowers/specs/2026-11-19-costos-y-compras-design.md`.

## Para qué

Tener la lista de insumos con lo que cuestan hoy, para que Costos calcule cada producto y la
mercadería cargada con lo que vino, en Gastos (pedido 118), actualice los precios.

## Quién lo usa

Solo Admin. Caja no entra, y nada de esto llega al menú público.

## Datos

### Insumo

| Dato | Detalle |
|---|---|
| Nombre | Obligatorio, por ejemplo "Harina 000" |
| Unidad de uso | Gramos, mililitros o unidades: en qué se mide en una receta |
| Observaciones | Texto libre, opcional |

### Cómo se compra (formas de compra)

Un mismo insumo llega de distintas formas: la bolsa de 25 kg o la de 50 kg, los huevos por
maple o por cajón. Desde el pedido 114 la forma de compra es del insumo, sin proveedor ni
precio, y se cargan varias de una vez, con un aviso si hay una casi igual.

| Dato | Detalle |
|---|---|
| Cómo se compra | Texto, por ejemplo "Bolsa de 25 kg" |
| Cuánto trae | En la unidad de uso del insumo: 25.000 g. Debajo, la equivalencia: «Son 25 kg» |

Cuánto trae una forma que ya tiene compras no se cambia: lo comprado se lee con ese contenido, y
cambiarlo cambiaría lo que costó (la bolsa de 25 kg pasada a 50 kg dejaba la harina a la mitad).
Para otro tamaño se agrega una forma nueva; el nombre sí se cambia (pedido 147, `PI306`).

### Quién la vende y a cuánto (pedido 114)

Se carga en la ficha de cada proveedor, en «Qué le comprás» (ver `03-proveedores.md`): una forma
de compra puede venderla más de un proveedor, cada uno con su precio de referencia (opcional), y
un proveedor vende varias. El precio de referencia vale hasta la primera compra a ese
proveedor; desde ahí se ve el de la última compra, y la referencia queda guardada por si se
anula.

Los productos de reventa (una botella de agua) son un insumo más, en unidades: su receta
lleva una unidad de ese insumo.

## Lo que cuesta un insumo hoy

1. Si tiene alguna compra recibida y no anulada (la mercadería cargada con lo que vino, en
   Gastos, pedido 118), el precio por unidad de uso de **la más reciente**, de cualquier
   proveedor y forma de compra: si la harina se compró por última vez a $32.000 la bolsa de
   25 kg, cuesta $1,28 el gramo. Cuenta aunque esa forma de compra se haya quitado después.
2. Si no tiene compras, el precio de referencia que se cambió por última vez, entre las formas
   de compra activas y los proveedores activos que las venden.
3. Si no tiene ninguna de las dos, no tiene costo, y las recetas que lo usan lo dicen.

No se guarda: se calcula cada vez. Si se anula la última compra, vuelve solo el precio de la
anterior.

## Pantallas

### Materia prima (`/admin/materia-prima`)

- Lista con nombre, unidad de uso, costo hoy (por kilo, litro o unidad, que se lee mejor que
  por gramo), de dónde sale ("Compra del 12/11" en verde, "Precio de referencia" en gris o
  "Sin precio" en rojo) y en cuántas recetas está.
- Buscar por nombre filtra mientras se escribe. «Todos los proveedores» muestra solo lo que se
  le compra hoy a uno, en cualquier presentación (pedido 117). Los desactivados, solo si se
  pide.

- «Sin precio en recetas» (pedido 120): solo los que se usan en una receta y no tienen precio.
  Se llega desde el aviso de Inicio.

### Avisos en Inicio (pedido 120)

Los cinco avisos de Materia prima de «Para atender», con sus reglas, están en `09-inicio.md`.

### Nuevo insumo, en dos pasos (pedido 113)

1. El insumo: nombre, en qué se mide en las recetas y observaciones. «Cargar y seguir».
2. Cómo se compra: varias formas de compra de una vez. Un aviso recomienda cargarlas ya, porque
   sin forma de compra no tiene precio, y «Saltar por ahora» lleva a su ficha.

Arriba de los dos pasos, un indicador con el paso hecho tildado.

### Ficha de un insumo

- Arriba, el costo hoy, cuántas formas de compra activas tiene y en cuántas recetas está.
- «Cómo se compra»: cada forma de compra con cada proveedor que la vende y su precio («De la
  compra del 12/11» en verde, o el de referencia en gris). Sin ningún proveedor dice «Ningún
  proveedor: sumalo desde Proveedores». «Agregar» suma formas; tocar una la cambia o la
  desactiva. Así se compara a quién conviene comprarle.
- Las últimas compras que lo trajeron: de quién, cuántas y a cuánto cada una. Cada una lleva a
  su gasto (pedido 118).
- Los productos cuya receta lo usa: la del producto o la receta propia de una presentación.
- Cada lista muestra hasta 3; con más, «Ver todas (N)» las abre y «Ver menos» las cierra.
- Desactivar y reactivar el insumo.

### Editar (pedido 115)

El nombre, en qué se mide y las observaciones, y debajo el bloque «Cómo se compra»: sumar
formas (al guardar vuelve a Editar), abrir una o quitarla con el tacho. Quitar la desactiva, no
la borra: las compras que la usaron quedan como estaban, y «Volver a usar» la trae de nuevo.

## Reglas

1. Nada se borra: un insumo y una forma de compra se desactivan.
2. Un insumo desactivado no se elige en una receta ni en una compra nueva. Las recetas que
   ya lo tenían lo siguen usando y lo muestran marcado.
3. La unidad de uso no se cambia si el insumo ya está en una receta o en una compra:
   cambiaría el sentido de todas sus cantidades.
4. Al crear un insumo con un nombre que ya existe, el sistema avisa y deja seguir.
5. Cada alta, cambio y desactivación queda en la auditoría, con el valor anterior.

## Fuera de alcance

Stock, stock mínimo y movimientos; preparaciones (una masa o una crema que se usa dentro de
otras recetas).

## Parte técnica (pedido 94)

- Base: `supabase/migrations/20261119120000_materia_prima.sql`. Tablas `insumos` y
  `formas_de_compra`; el encargado y el admin activos de su local las ven y las cambian (pedido 231), nadie borra. El
  trigger `formas_de_compra_reglas` rechaza un insumo o un proveedor de otro local (`PI301`) y
  una forma nueva de un insumo desactivado (`PI302`).
- `costo_de_insumos()` (`security invoker`) da por insumo el costo en centavos por unidad de
  uso, con seis decimales, y su origen. Por ahora mira solo la referencia de la forma activa
  cambiada por última vez; Compras (pedido 96) le suma la última compra.
- La regla 3 (la unidad de uso no cambia si el insumo está en una receta o una compra) se
  agrega con los pedidos 95 y 96: hoy no hay recetas ni compras.
- Servidor: `src/lib/materia-prima/` (`consultas.ts`, `escritura.ts`, `esquemas.ts`,
  `costo.ts`, `pantalla.ts`). Pantallas en `src/app/admin/(panel)/materia-prima/`: lista,
  `nuevo`, `[id]` (ficha), `[id]/editar`, `[id]/formas/nueva` y `[id]/formas/[forma]`.
- La lista muestra en cuántas recetas está cada insumo y la ficha, el último precio pagado de
  cada forma de compra, las últimas compras que lo trajeron y las recetas que lo usan
  (`src/lib/materia-prima/usos.ts`, `src/lib/compras/delInsumo.ts`).

## Ideas de avisos (pedido 126)

Ofrecidas el 2026-11-26 en la revisión del módulo, sin elegir todavía:

1. Un insumo activo sin proveedor en «Quién la vende».
2. Un insumo usado en recetas sin compras en 60 días (precio viejo).
3. Un insumo sin recetas ni compras en 90 días (candidato a desactivar).
4. Dos insumos con nombres casi iguales (posible duplicado).

## Revisión general (pedido 242, 2026-12-21)

- En qué se mide un insumo no cambia si está en una receta, en una preparación o en una compra.
- El precio de referencia que vale es el cargado último (`proveedores_de_formas.fecha_del_precio`):
  desactivar o volver a activar lo que vende un proveedor no lo hace más nuevo.
- «Recetas que lo usan» no lleva a la ficha de un producto desactivado, y suma las preparaciones.
