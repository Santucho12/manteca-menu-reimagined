# Plan: Compras vuelve a ser una sección (pedido 199)

Spec: `docs/superpowers/specs/2026-11-30-modulo-de-compras-design.md`. Las restricciones globales
del spec valen para cada tarea. Cada tarea corre sus tests nuevos (verlos fallar y después pasar)
y `npm run tipos`.

## Tarea 1: la base

- Test: `tests/reglas/compras-varias.base.test.ts`.
  - Dos proveedores, uno pagado y otro por pagar: dos compras, un gasto y un por pagar.
  - Lo cargado queda como lo pedido.
  - Repetir la clave no duplica.
  - Si una compra falla, no queda ninguna.
  - Sin compras, `PU317`. Caja, rechazada.
- Migración: `supabase/migrations/20261130160000_compras_varias.sql`, con su reversa, y al final de
  `supabase/schema.sql`. Se aplica a `mantecatest`, se prueba la reversa y se vuelve a aplicar.
- Tipos: `compras_cargar_varias` en `src/lib/supabase/tipos.ts`.

## Tarea 2: el servidor

- `src/lib/compras/esquemas.ts`:
  - `esquemaCompras`: una o más compras, cada una con su clave y su pago, y el proveedor sin
    repetirse.
  - `comprasParaLaBase`.
  - Tests puros en `esquemas.test.ts`.
- `src/lib/compras/escritura.ts`: `cargarCompras`, que llama a `compras_cargar_varias`.
- `src/lib/compras/consultas.ts`:
  - `listarCompras(cliente, { mes, proveedorId })`: lo recibido del mes, con el estado del pago.
  - `estadoDelPago`, puro y con su test.
  - Test de servicio en `tests/servicios/compras-lista.base.test.ts`.
- `src/lib/compras/destino.ts`: `enlaceDeLaCompra` va a `/admin/compras/[id]`.

## Tarea 3: las pantallas de Compras

- `src/app/admin/(panel)/compras/`:
  - `page.tsx`: la lista.
  - `nueva/page.tsx`, con `FormularioDeCompras.tsx` y un bloque por proveedor.
  - `[id]/page.tsx`: la ficha.
  - `[id]/editar/page.tsx`: lo mudado de Gastos.
  - `acciones.ts`.
  - Tests de fuente en `compras/pantallas.test.ts`.
- La barra lateral (`src/lib/acceso/estados.ts`, los íconos y las cuentas) y el «Cómo funciona» de
  Compras.

## Tarea 4: Gastos sin cargar mercadería

- Se borran `QueCargas`, `queCargas.ts`, `gastos/mercaderia/page.tsx`, `FormularioDePedido`,
  `OtrosFormularios` y `gastos/[id]/que-vino`. `gastos/lo-que-vino` se muda a Compras.
- `nuevo/page.tsx`: solo un gasto.
- Mercadería sale de las categorías de los formularios, salvo la que ya tiene lo cargado.
- `LoQueVino.tsx` lleva «Ver la compra», y `Pago.tsx` lleva a editarla.
- Se actualizan sus tests.

## Tarea 5: los demás caminos

- Ficha del proveedor: «Nueva compra» y «Ver sus compras», sin «Pedidos sin recibir».
- `proveedores/[id]/pedido` y `gastos/compra/[id]` redirigen.
- Materia prima: «Pedir» por proveedor.
- Avisos de Inicio: se sacan los dos que ya no aplican, y los demás llevan a Compras.

## Tarea 6: documentos y cierre

- Se actualizan:
  - `docs/modulos/12-compras.md`, `04-gastos.md`, `03-proveedores.md` y `09-inicio.md`;
  - la línea de Compras en `CLAUDE.md`;
  - el «Cómo funciona»;
  - `PEDIDOS.md`.
- E2E: `e2e/compras.spec.ts` reemplaza lo de mercadería; se sacan los tests de lo que se fue.
- Puros, tipos, lint y los tests de base de compras.
