# Editar lo que vino (pedido 190) y Cargar gasto o compra (pedido 192)

Decidido con Santiago el 2026-11-30, en el chat («perfecto, aplicá ambos pedidos»), a partir de la
revisión lógica de lo que vino.

## Restricciones globales

- TDD: cada test se escribe primero y se lo ve fallar. Tests sin mocks: lo que toca datos, contra
  `mantecatest`; lo puro, llamado directo.
- Largo: 20 líneas por función en `.ts`, 80 por componente en `.tsx`, 300 por archivo.
- Todo en español; textos de pantalla en rioplatense, con voseo.
- Plata en centavos enteros (`bigint` en la base, `number` entero en TypeScript).
- Solo el admin. Nada se borra: se anula con motivo, y todo queda en la auditoría.
- Las migraciones se aplican solo a `mantecatest` (`CLAUDE.local.md`); pruebas y la real, cuando
  Santiago lo decida. Sin `git push`.

## Pedido 190: Editar lo que vino

Dos números: **lo que vino** (los artículos más otros cargos, que dan el costo de cada insumo) y
**lo que se pagó** (la plata que salió).

| Cuándo | Qué pasa al editar |
|---|---|
| Por pagar | Lo que se debe pasa a ser el nuevo total. |
| Al pagar | La ventana de pago lleva a «Corregir lo que vino» y vuelve con el total corregido. |
| Pagada | Lo pagado no cambia solo. Si no da lo mismo, se elige qué pasó con la diferencia. |

Pagada, con `saldo = lo pagado + lo pagado aparte − lo que vino`:

- `saldo > 0` (vino de menos): **Me lo deben** (queda a favor en esa compra, hasta que lo traigan:
  se suma editando otra vez), **Me devolvieron la plata** (lo pagado baja a lo que vino) o **No lo
  recupero** (queda como pérdida).
- `saldo < 0` (vino de más): **Lo pago después** (un por pagar aparte, a ese proveedor, con su
  vencimiento) o **Ya se lo pagué** (lo pagado sube a lo que vino). Si fue un regalo, se carga a $0.
- Lo que pagó la caja no se corrige desde acá: solo «Me lo deben», «No lo recupero» y «Lo pago
  después».
- Descontarlo en la próxima factura necesita una cuenta corriente con el proveedor: sigue afuera.

### Base (`20261130140000_editar_lo_que_vino`)

- `compras.diferencia` (`a_favor` | `perdida`): cómo se nombró lo pagado de más.
- `gastos_por_pagar.diferencia_de` (→ `gastos`): lo que quedó por pagar de una compra ya pagada.
- `compras_editar(datos)`: anula la versión anterior («Se corrigió lo que vino») y crea la nueva
  con el mismo proveedor, día, factura, gasto, por pagar y fecha de carga, así el orden del costo
  no cambia. Lo pedido de cada artículo se conserva, y lo pedido que se saca queda en cero: el aviso
  de pedido incompleto lo sigue viendo. Los por pagar aparte sin pagar se anulan y se vuelven a
  calcular. La clave evita el doble envío. Errores nuevos: `PU313` (falta elegir qué pasó),
  `PU314` (lo de la caja), `PU315` (falta el vencimiento), `PU316` (el pago quedaría en cero).
- `compras_desde_gasto` no ofrece «Agregar qué vino» al pago de algo que quedó por pagar aparte:
  lo que vino ya está en su compra.

### Pantallas

- `/admin/gastos/lo-que-vino/[compra]`: proveedor, día y factura a la vista; los artículos y otros
  cargos para editar; si está pagada y no da lo mismo, «La diferencia», con sus opciones.
- La ficha del gasto suma «Editar lo que vino» y, debajo de lo que vino, lo pagado y la diferencia.
- La pantalla de lo por pagar de una compra (pedido 185) muestra lo que vino, con «Editar lo que
  vino»; la ventana de pago suma «¿Vino distinto? Corregí lo que vino».
- Inicio no cuenta como «compra sin detalle» el pago de lo que quedó por pagar aparte.

## Pedido 192: ¿Qué cargás?

- `/admin/gastos/nuevo` pregunta primero **¿Qué cargás?**: «Un gasto» o «Una compra de
  mercadería» (`?que=compra`).
- Un gasto: el formulario de siempre, sin Mercadería en las categorías. El cartel naranja se va.
- Una compra: **¿Cargás lo que vino?** «Con los artículos» (el formulario de lo que vino) o «Solo
  el total» (`&solo=total`): el de gasto, sin «¿Se repite?» y con la categoría fija en Mercadería.
  No cambia ningún precio; lo que vino se le agrega después.
- «Recibir» de un pedido sigue abriendo `/admin/gastos/mercaderia`.

## Tareas

1. Tests de la base de `compras_editar`; la migración y su reversa, aplicadas y probadas.
2. Lo puro: el saldo, las opciones de la diferencia y el esquema de la edición.
3. El servicio que lee la compra para editarla y el que la guarda, con su test de base.
4. Las pantallas de 190, con sus tests.
5. Las de 192, con sus tests.
6. Las pruebas de Playwright que cambian, la ayuda, los módulos y `PEDIDOS.md`.
