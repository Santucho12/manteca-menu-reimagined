# La mercadería en Gastos: plan de implementación (pedido 118)

> Sin superpowers en esta computadora: se ejecuta a mano, tarea por tarea, con TDD.

**Spec:** `docs/superpowers/specs/2026-11-25-mercaderia-en-gastos-design.md`

## Global Constraints

Las mismas del spec:

- tests sin mocks contra `mantecatest`, con la fecha como parámetro;
- TDD, con el `test:` antes que el `feat:`;
- límites de 20, 80 y 300 líneas;
- español, y voseo en pantalla;
- centavos enteros;
- sesión del usuario y RLS: solo el admin;
- nada se borra, y toda escritura deja auditoría;
- la migración solo a `mantecatest`, después de mirar que no choque con otra sesión;
- sin `git push`, y cada archivo con su ruta;
- el chequeo completo una sola vez, en la tarea 7;
- decide Santiago.

## Review Focus

1. Un gasto de la caja con detalle: sacarle el detalle no cambia la caja y lo deja en
   Mercadería.
2. Anular todo algo por pagar que ya se pagó no deja ni un pago suelto ni lo por pagar vivo.
3. Al sacar el detalle, cada insumo vuelve al precio anterior.
4. La Mercadería renombrada sigue andando, y la marcada no se desactiva.
5. Ninguna compra queda sin camino en pantalla: cada una se ve desde su gasto, y cada pedido
   desde su proveedor.

### Task 1: Base

- Tests primero:
  - `tests/reglas/compras.base.test.ts`:
    - el detalle en un gasto a mano, en uno de la caja anotado en el turno, en uno del cierre y
      en el pago de algo por pagar;
    - `PU312` en uno anulado, en uno que ya tiene detalle y en otra categoría;
    - sacar el detalle: el gasto queda y el insumo vuelve al precio anterior;
    - anular todo: el gasto, lo por pagar y su pago;
    - el gasto de la caja: `PC306` al anular todo, y Mercadería al sacar el detalle;
    - `PG213`, y una compra con la Mercadería renombrada.
  - `tests/rls/compras.base.test.ts`: la firma nueva de `compras_anular`, que caja, invitado,
    encargado y el admin de otro local no ejecutan.
  - Revisar las tres de `tests/verificacion/` con compras y poner al día lo que cambie.
- Ver los tests fallar. Mirar que no haya otra sesión con migraciones. Escribir
  `20261125120000_mercaderia_en_gastos` y su reversa, aplicarla a `mantecatest`, verlos pasar,
  probar la reversa dentro de una transacción que se deshace y mirar los avisos de seguridad.
- La siembra marca la Mercadería: `scripts/ejemplos/local.ts` y la del local B de las pruebas.
- `schema.sql` y `src/lib/supabase/tipos.ts` al día. Commit `test:` y después `feat:`.

### Task 2: Servidor y puros

- `src/lib/compras/`:
  - `anularCompra` con `soloElDetalle`;
  - `detalleDelGasto`;
  - `pedidosDelProveedor`;
  - se borran `listarCompras`, `filtrosDeCompras`, `enlaceDeCompras` y sus tests.
- `src/lib/gastos/`:
  - el tipo `mercaderia` en `pantalla.ts`, `consultas.ts` y `resumenPorCategoria.ts`;
  - la marca «Con detalle» en las filas;
  - el aviso de Mercadería reconoce la marca y lleva a «Cargar con lo que vino».
- `src/lib/auditoria/textos.ts`: una compra lleva a su gasto, y un pedido a su proveedor.
- `src/lib/acceso/estados.ts`: sin «Compras». Ayudas: se va la de Compras y se ponen al día
  las de Gastos y Proveedores.
- Tests: los puros de cada archivo y `tests/servicios/mercaderia.base.test.ts`: el detalle del
  gasto, la lista con el tipo y la marca, y los pedidos del proveedor.

### Task 3: Gastos

- `/admin/gastos/mercaderia`: el formulario con detalle (`FormularioDeCompra`, `Renglones` y
  `useCargarCompra`, movidos), con `?proveedor=`, `?fecha=` y `?pedido=`.
- `/admin/gastos/[id]/que-vino`: «Agregar qué vino» (`FormularioDesdeGasto`, movido).
- La ficha del gasto:
  - «Lo que vino»;
  - «Agregar qué vino»;
  - «Sacar lo que vino», con motivo;
  - «Anular», que dice qué más anula.
- Pagados: «Solo la mercadería» y la marca. Cargar gasto: el enlace en lugar del aviso. Para
  clasificar, sin «Es una compra».
- Las acciones pasan a `src/app/admin/(panel)/gastos/acciones-de-mercaderia.ts`.
- `e2e/mercaderia.spec.ts`, primera parte: cargar con lo que vino, y agregar y sacar el detalle
  de un gasto de la caja.

### Task 4: La ficha del proveedor

- `/admin/proveedores/[id]/pedido`: «Armar pedido» (`FormularioDePedido`, movido).
- El bloque «Pedidos sin recibir», con «Recibir» (que lleva a `/admin/gastos/mercaderia?pedido=`)
  y «Anular pedido». Se va el bloque «Compras». «Lo pagado» suma la marca «Con detalle».
- `e2e/mercaderia.spec.ts`, segunda parte: armar un pedido y recibirlo. Caja e invitado no
  entran.

### Task 5: Sacar Compras

- Se borran `src/app/admin/(panel)/compras/` y `e2e/compras.spec.ts`.
- La ficha del insumo lleva cada compra a su gasto.
- No queda ninguna referencia a `/admin/compras`.

### Task 6: Documentos y reglas

- `docs/modulos/04-gastos.md`, `12-compras.md`, `03-proveedores.md`, `10-materia-prima.md` y
  `docs/producto.md`.
- Con el OK de Santiago, la regla de las compras en `CLAUDE.md` y en `pre-finish`.
- Buscar los términos viejos en todo el repo y en las skills (`pre-finish`, paso 7).
- `PEDIDOS.md`.

### Task 7: Cierre

- `npm run verificar` entero.
- `npm run e2e`, si Santiago lo pide. Si no, queda anotado.
- Capturas en computadora y celular de Gastos, la ficha del gasto, el formulario con detalle y
  la ficha del proveedor, abiertas y miradas.
- `pre-finish` y `PEDIDOS.md`.
