# Arreglos de la revisión general

Santiago, 2026-12-21: «ok arregla todo eso», sobre los 25 puntos de
`docs/verificacion/revision-general-2026-12-21.md`. Son los pedidos 239 a 243, uno por grupo de
módulos, en una sola rama (`fix/revision-general`).

El detalle de cada punto (qué pasa, causa con `archivo:línea`, cómo se repite) está en ese
documento y no se repite acá. Acá está **cómo queda**.

## Para qué

Que ninguna acción del día (cobrar, cerrar, pagar, corregir) trabe a quien está en el mostrador ni
deje un número mal, y que lo que se corrige no cambie lo que no se tocó.

## Restricciones globales

- **Tests primero** y vistos fallar; sin mocks: lo que toca datos, contra la base de pruebas.
- **Largo:** 20 líneas por función en `.ts`, 80 por componente en `.tsx`, 300 por archivo.
- **Español** rioplatense con voseo en pantalla; nombres y comentarios en español.
- **Plata en centavos enteros.** Nunca punto flotante para un monto.
- **Nada se borra, se anula** con motivo, y toda escritura deja auditoría.
- **Quién decide:** Santiago. La base real y la publicación, solo con su OK. El menú real no se toca.
- **Migraciones:** en pruebas, con reversa probada y `schema.sql` al día.
- Nada de lo decidido antes cambia si no está en esta lista: conteo a ciegas, tolerancia, venta sin
  conexión con la fecha y el turno en que llega, lo pagado de más como saldo a favor.

## Caminos que se miraron

- **Un pedido por punto (25).** Más prolijo en el papel, pero varios tocan las mismas funciones y se
  pisarían. Descartado.
- **Rehacer cada módulo.** No hace falta: son fallas puntuales. Descartado.
- **Cinco pedidos por módulo, con la mínima corrección que resuelve cada punto.** El elegido.

---

## Pedido 239 · Vender y Ventas

### Editar no cambia lo que no se tocó (puntos 8 y 18)

Cada renglón que ya estaba en la venta viaja con su id. La base lo busca en lo que la venta tenía
guardado:

- conserva su nombre, su precio y el precio que tenía el menú, aunque el menú haya cambiado o ya no
  tenga ese producto;
- si cambia la cantidad, se cobra al precio que tenía;
- el costo se conserva también en lo surtido;
- lo que se suma va al precio de hoy.

**Precio por cantidad.** Una categoría que quedó como estaba conserva sus subtotales. Si se tocó
algo de esa categoría, se rehace con sus precios guardados y los paquetes de hoy, y vale lo que salga
menos. La pantalla y la base hacen la misma cuenta.

**Tipo de venta desactivado.** Se muestra como «(desactivado)» y se puede guardar con él. No se puede
elegir en otra venta.

**Motivo del precio a mano.** Viene el que tenía y se guarda el que se escribe.

**Descuento.** Vuelve como se hizo: porcentaje, monto o total final. Si después cambian los productos,
un «Total final» pasa a ser el monto que descontaba: si no, lo que se agrega saldría gratis.

### Precio a mano en lo surtido (punto 1)

Igual que en un producto común: se cobra el precio escrito, no entra en el precio por cantidad, queda
marcado y guarda el precio del menú de ese momento, para «Cobrado por debajo del menú» y su aviso.

### Descuentos y balanza (punto 3)

- El porcentaje acepta hasta dos decimales, con coma o punto. Los montos, centavos.
- Mientras el descuento esté abierto y le falte algo, no se puede confirmar, y la barra de «A cobrar»
  dice qué falta. Lo mismo con el medio, el motivo del precio y el motivo de la edición.
- Un descuento que se lleva todo, o un total final que no baja el total, no se aplica y lo dice.
- La balanza deja el campo vacío mientras se escribe y no suma sin un peso.

### Ventas sin mandar (punto 2 y 15 d)

- Se manda cada una por separado: una rechazada no frena a las demás.
- **Rechazos que se arreglan solos** (traba del cierre, caja cerrada, sin sesión, falla de conexión):
  quedan en espera y se reintentan. **Los demás** quedan marcados con su motivo: «Corregir» abre la
  cuenta en Vender con todo cargado y la misma clave; «Descartar» pide motivo y deja registro en
  Auditoría.
- Cada una guarda qué llevaba, a qué hora y quién la cobró. Si la sesión es de otra persona, no se
  manda sola: dice de quién es y ofrece «Mandarla a mi nombre». El autor lo sigue poniendo la sesión.
- El cartel sale también en Cargar cierre.
- **Sesión cerrada al cobrar:** la venta queda en el equipo y el aviso lo dice. En cualquier otro
  formulario, el error es «Tu sesión venció. Volvé a ingresar.» y lo escrito queda.

### Mensajes (15 e y f)

El rechazo va dentro de la barra de «A cobrar». Tienen su texto la cantidad (`PV313`), el tipo de
venta (`PV316`) y el precio a mano (`PV323`). Si un producto dejó de venderse, dice cuál salió.

### Aviso «con una más pagás menos» (punto 19)

En la cuenta de Vender, cuando sumar unas pocas baja el total de esa categoría: «Con 1 más pagás
$14.000,00 en vez de $17.500,00.». No cambia ningún precio.

### Detalles (punto 25)

Precio a mano con centavos; buscador sin tildes; «1 producto»; con un medio filtrado, la fila muestra
todos los medios de la venta; el estado del turno vuelve a preguntarse aunque una lectura falle.

---

## Pedido 240 · Caja y cierres

- **Lo anotado en un turno sin ventas (4)** pasa al turno siguiente que sí vendió: se ve, suma a su
  esperado y no se pierde.
- **Caja cerrada (5):** traba solo Vender. La caja ve el resultado de su cierre, sus ventas y Salir.
- **Un solo criterio de «cierra» (6):** cierra si el total y cada tipo controlado están dentro de la
  tolerancia. Lo usan la ficha, la lista, Control, Reportes e Inicio. La ficha de un cierre no dice
  «sin cerrar», y de noche el fondo del mediodía de ese día es el anterior correcto.
- **Cambiar turno o fecha (7)** conserva los medios, lo que queda y el comentario; cambia solo lo del
  turno (fondo, movimientos, tipos).
- **Encargado y caja (16):** el encargado sale en los filtros por persona; «Anular» aparece solo si se
  puede; la caja ve quién cobró y las ediciones de la venta.
- **Cerrar la noche antes de hora (20)** pide confirmación: «Todavía no son las 23. ¿Cerrás la caja de
  hoy?».
- **Detalles:** pastillas alineadas en Cierres y los controles por tipo leídos por tandas.

## Pedido 241 · Gastos, Compras y Proveedores

- **Anular y corregir (9):** lo que quedó de un pago en parte no vuelve como deuda aparte; anular una
  compra anula también lo que se le debía por una corrección; corregir algo que no cambia el total no
  pide nada; la ficha del pago dice que se anula la compra.
- **Saldo a favor (10):** Nueva compra lo lee de las notas de crédito, avisa y deja usarlo; a un pago
  hecho con saldo no se le cambia el proveedor.
- **Compras (11):** $0 vale como bonificado y se marca; un precio vacío se avisa; al cambiar el artículo
  se limpia el precio; la factura llega a Gastos; la nota conserva su fecha; el proveedor de una compra
  no se cambia desde el gasto; anulada la nota, la compra deja de decir que la tiene.
- **Pagos (12):** «Pagarla» abre siempre; se le puede pagar una parte a un proveedor desactivado; «Pagar
  deuda» deja elegir la fecha; lo que queda de un pago en parte se lee igual en compu y celular; mensaje
  propio al anular en otro orden; «Mandar el pedido» manda lo que se pidió.
- **Lo cargué mal (21):** al corregir una compra pagada, una salida que solo corrige el monto. Compras y
  Gastos dicen el mismo «se debe». «Marcar como pago» aclara que la da por pagada entera.
- **Detalles:** los de Gastos, Compras y Proveedores del punto 25.

## Pedido 242 · Menú, Costos, Materia prima y carta

- **Carta (13):** la forma se escribe siempre que la categoría se venda en más de una.
- **Precios (14):** el aumento se aplica una vez; pasar una receta a «por tamaño» reparte los insumos por
  lo que rinde; al cambiar de categoría, un precio propio viejo no vuelve solo.
- **Errores mudos (15 a, b, c):** receta sin insumos, foto subiendo y cambio de medida dicen qué pasa.
- **Materia prima (24):** el tacho de una forma pregunta; un insumo cuenta las preparaciones; la medida no
  se cambia si tiene compras o está en una preparación; una preparación se puede desactivar.
- **Detalles:** los de Menú, Costos y Materia prima del punto 25.

## Pedido 243 · Inicio, Reportes, Auditoría y números del menú

- **Números del menú (17):** cargan aparte; si una lectura falla, no se ve el número y nada más.
- **Auditoría (22):** se lee sin código: qué producto, de cuánto a cuánto, qué venta, con enlace. El
  encargado no ve ahí los recargos, los costos ni las cuentas, y la base no le deja leer los recargos.
- **Avisos (23):** los turnos viejos sin cierre se siguen avisando; pagar juntas varias deudas iguales no
  es un duplicado; los demás dicen cuáles son y llevan a donde se arregla.
- **Contraseña (15 g):** cada falla con su motivo.
- **Detalles:** los de Reportes, textos de ayuda y aspecto del punto 25.

## Queda para quien construye

Los nombres internos, en qué archivo va cada función y el texto exacto de los mensajes que no están
escritos acá. Lo que cambie una regla se anota en `docs/modulos/` y en la ayuda de su pantalla.
