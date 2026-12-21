# Proveedores

Módulo 2 de `PROPUESTA.md`. Cuarto paso del orden de construcción.

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo y se acordó
con Santiago el 2026-10-06. La parte técnica se escribe al construirlo.

## Para qué

Tener a mano a quién se le compra, cómo contactarlo y cuánto se le pagó.

## Quién lo usa

Solo Admin. Caja no entra a este módulo.

## Datos de un proveedor

| Dato | Detalle |
|---|---|
| Nombre | Obligatorio |
| Teléfono | El de WhatsApp. Opcional |
| Ubicación | Texto libre. Opcional |
| Qué le comprás | Desde el pedido 116, lo que se le compra de Materia prima (ver la ficha). El texto libre de antes queda, sin escribirse más, y se muestra en la lista si no tiene nada sumado |
| Observaciones | Texto libre. Acá van también el alias, el CBU o el CUIT |

## Pantallas

### Proveedores (`/admin/proveedores`)

- Lista con nombre, qué se le compra, teléfono, lo pagado en el mes y lo por pagar (pedido 86).
  Qué se le compra son los insumos que tiene sumados (pedido 116).
- Buscar por nombre filtra mientras se escribe. «Toda la materia prima» filtra a quiénes se les
  compra un insumo, en cualquier presentación (pedido 117). La lista está paginada.
- Cada fila tiene el botón de WhatsApp, que abre el chat con ese proveedor. No arma ningún
  pedido. Si el proveedor no tiene teléfono, el botón no aparece.
- Los desactivados no se ven, salvo que se pida verlos.

### Ficha de un proveedor

Desde el pedido 199: «Nueva compra» abre una compra en Compras con el proveedor elegido; sus
compras se ven en Compras, con el filtro por proveedor (Santiago sacó «Ver sus compras»). «Armar pedido» lleva a la compra nueva, y
«Pedidos sin recibir» se fue.

- Los datos de contacto, con el botón de WhatsApp.
- Los gastos cargados a ese proveedor, del más nuevo al más viejo.
- El total pagado en el mes y en el año, y lo por pagar: lo anotado a ese proveedor, sin anular
  y sin un pago vigente (pedido 86).
- Acciones: editar, desactivar y reactivar.
- **Armar pedido** (pedido 118): lo que se le pide, de lo que se le compra. Queda en «Pedidos sin
  recibir», el más viejo primero, con «Mandar por WhatsApp» (el chat con el pedido escrito; sin
  teléfono no aparece), «Recibir» (abre Cargar con lo que vino, en Gastos, con lo pedido, para
  corregir lo que llegó de verdad) y «Anular pedido».
- «Lo pagado este año» son sus gastos, de a 25 con paginado; el contador no cuenta lo anulado,
  que se ve tachado (pedido 124). La mercadería va pintada de turquesa, sin etiqueta de detalle (pedidos
  118 y 180).
- **Lo que le debés** (pedido 124): lo anotado a ese proveedor sin pagar, con su vencimiento. Todo
  lleva a Gastos con el pago abierto, venza cuando venza (pedido 241).
- **Pagar deuda** (pedidos 227, 228, 233 y 241): se elige el día y se tilda lo que se paga, juntas o un monto, y va de lo
  más viejo a lo más nuevo; lo que no alcanza queda por pagar con lo que falta. El saldo a favor se
  usa ahí mismo, pero la nota de crédito de una compra no paga esa misma compra: va a las otras. Si
  solo está tildada la compra de la nota, la ventana lo dice en lugar de ofrecer el saldo.
- Al armar un pedido se ve un **total estimado** (último precio pagado o referencia, y cuántos
  artículos no tienen precio); no va en el mensaje. Cada pedido se puede **Cambiar** (se anula
  el anterior y se crea el nuevo en un paso, con la fecha del original) y **Copiar** (el mismo
  texto del WhatsApp, sirve sin teléfono) (pedido 124).
- **Desactivado** (pedido 124) no ofrece armar pedido, sumar lo que se le compra, ni recibir o
  cambiar sus pedidos (anularlos sí). Antes de desactivarlo, la ficha avisa los pedidos sin
  recibir.
- **Qué le comprás** (pedidos 114 y 116): cada insumo de Materia prima en la forma de compra que
  le vende, con su precio. «Agregar» suma varios de una vez; tocar uno abre su precio de
  referencia, que se cambia, y «Desactivar» lo deja como «Ya no se le compra»: no se ofrece al
  cargarle una compra ni al armarle un pedido, y lo comprado queda como estaba.
- El **precio de referencia** es lo que cobra hoy, si se sabe, y con eso ya se calcula el costo
  de las recetas. Vale hasta la primera compra a ese proveedor; desde ahí se ve lo que se le
  pagó («De la compra del 12/11»), y la referencia queda guardada por si se anula esa compra.

### Nuevo proveedor y Editar

- Al cargarlo se puede elegir qué le comprás, de lo que hay en Materia prima, con su precio de
  referencia si se sabe; «Agregar otra» suma más. Es opcional. Si sumarlo falla, el proveedor
  queda cargado y se avisa (pedido 116).
- Editar muestra debajo su bloque «Qué le comprás».

## Avisos en Inicio (pedido 125)

Pedido sin recibir hace 1 semana o más, posible pago repetido, deuda vencida, pedido que llegó
incompleto, pago fuera de lo normal y mercadería sin lo que vino (este último se sacó en el pedido 199). Sus reglas están en
`09-inicio.md`.

## Reglas

1. Un proveedor no se borra: se desactiva y conserva sus gastos.
2. Un proveedor desactivado no aparece para elegir en un gasto nuevo.
3. Al crear uno con un nombre que ya existe, el sistema avisa y deja seguir.
4. Los totales de la ficha no cuentan los gastos anulados.
5. Si tiene algo por pagar, la ficha avisa "Tiene $X por pagar": desactivarlo no lo cancela y
   sigue en Próximos pagos (pedido 86).

## Casos de borde

- Proveedor sin ningún gasto: la ficha muestra el contacto y los totales en cero.
- Teléfono mal escrito: el botón de WhatsApp abre un chat que no existe. Al guardar se
  valida que sean solo números, con el código de área.
- Se desactiva un proveedor con un gasto recurrente activo: el sistema avisa, y el
  recurrente sigue generando hasta que se lo desactive aparte.

## Qué queda en la auditoría

Cada alta, cambio, desactivación y reactivación, con el valor anterior y el nuevo.

## Fuera de alcance

- Cuenta corriente, saldos y vencimientos.
- Campos propios para CUIT, alias o CBU.

## Dónde se aparta de la propuesta

| Propuesta | Acá | Por qué |
|---|---|---|
| Materias primas y precio por proveedor | «Qué le comprás» en la ficha, con su precio de referencia | Pedidos 114 y 116, con Materia prima por excepción de Santiago |
| Orden de compra por WhatsApp | «Armar pedido» en la ficha, que se manda por WhatsApp y se recibe desde ahí | Pedidos 96 y 118 |

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Qué se le compra | Lo de Materia prima, con su precio (pedidos 114 y 116); antes, un texto libre |
| WhatsApp | Botón que abre el chat |
| Ficha | Contacto y gastos pagados, con total del mes y del año |
| Datos para pagarle | En Observaciones |

## Parte técnica

Construido el 2026-10-08 (pedido 26). El detalle está en
`docs/superpowers/specs/2026-10-08-proveedores-design.md`.

- **Base:** tabla `proveedores`. El admin activo lee, carga y cambia los de su local con RLS;
  el local lo pone la base con la sesión y nadie borra.
- **Teléfono:** se escribe como sea y se guarda en formato internacional (`549…`); el botón
  abre `https://wa.me/<teléfono>`. No se acepta un número con el 15 y sin característica.
- **Pantallas:** `/admin/proveedores` (búsqueda, desactivados, paginado de a 25), alta,
  ficha y edición.

Con el módulo de Gastos (pedido 27) se sumaron lo pagado en el mes en la lista, los gastos
del año y los totales del mes y del año en la ficha, y el aviso cuando tiene gastos
recurrentes activos: si se lo desactiva, esos recurrentes se siguen cargando.

## Ideas de avisos (pedido 126)

Ofrecidas el 2026-11-26 en la revisión del módulo, sin elegir todavía:

1. Un proveedor activo sin compras en 90 días (candidato a desactivar).
2. Un proveedor con pedido pendiente y sin teléfono para avisarle.
3. Un proveedor al que va el 70 % o más de lo pagado en el mes.
4. Lo pagado a un proveedor este mes, 30 % o más que el mes pasado.
