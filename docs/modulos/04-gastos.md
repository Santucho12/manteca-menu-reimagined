# Gastos

Módulo 12 de `PROPUESTA.md`. Quinto paso del orden de construcción.

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo y se acordó
con Santiago el 2026-10-06. La parte técnica se escribe al construirlo.

## Para qué

Registrar todo lo que sale, para que el resultado del mes (ventas menos gastos) sea real.

## Quién lo usa

Solo Admin. Caja no entra a este módulo: anota lo que pagó con la caja, en el momento («Turno abierto») o
en su cierre, y eso llega acá como un gasto, con la categoría que eligió (pedido 105).

## Datos de un gasto

| Dato | Detalle |
|---|---|
| Fecha | Por defecto hoy; se puede cambiar. Define a qué mes cuenta |
| Categoría | Obligatoria |
| Monto | Obligatorio, mayor que cero |
| Descripción | Opcional |
| Proveedor | Solo en las categorías que lo piden (Mercadería arranca pidiéndolo), y ahí es obligatorio |
| Medio de pago | Efectivo de la caja (solo desde la caja: lo anotado en el turno o un cierre), efectivo aparte (no sale de la caja), transferencia, tarjeta, cheque u otro |
| Número de comprobante | Texto, opcional. No se adjuntan fotos |

## Categorías

Arrancan siete: Mercadería, Alquiler, Servicios, Sueldos, Impuestos, Mantenimiento y Otros.
El admin puede sumar, renombrar y desactivar categorías.

Las categorías no se marcan como fijas ni el formulario lo pregunta: todos los gastos cuentan
igual (Santiago, 2026-11-30, pedido 193; reemplaza a la marca de los pedidos 129 y 170).

Mercadería es la compra de insumos y de productos de reventa. En esta fase se carga como
gasto (`docs/producto.md`).

Existe además **Sin clasificar**, que usa el sistema para los gastos de un cierre que no traen
categoría (los de antes del pedido 105). No se puede elegir a mano ni desactivar; los gastos
que Caja anota ahora llevan la categoría que eligió.

## Gastos fijos

Un gasto fijo (en la base, `gastos_recurrentes`) deja un pago por pagar cada vez que toca:
categoría, monto, descripción, proveedor, medio de pago, frecuencia y día. Hasta el 2026-10-27 se
llamaban "recurrentes" (Santiago no los entendía con ese nombre, pedido 58).

- Frecuencia: mensual, bimestral o anual.
- Se cargan desde "Cargar gasto", eligiendo cada cuánto se repite.
- El día que toca, el pago queda **por pagar**, con el monto del fijo, en Próximos pagos.
- **Cuenta en el resultado cuando se marca Pagado**, con la fecha en que se pagó (Santiago,
  2026-10-28, pedido 65). Hasta entonces nacía ya contado.
- Su pago queda marcado "Fijo · Todos los meses" en Pagados.
- Si ese mes el monto fue otro, se corrige al marcarlo pagado. Si no se paga, se quita con
  "No se paga", con motivo. Antes de que venza, el botón se ve en gris y bloqueado, y al pasar el
  mouse (o tocarlo en el celular) dice por qué y desde cuándo se puede (Santiago, 2026-11-30,
  pedido 181).
- En Próximos pagos y Pagados, la columna se llama **Frecuencia** y lo que no se repite dice
  **Única vez** (Santiago, 2026-11-30, pedido 182; antes, «Origen» y «Suelto»).
- **Medio de pago** se elige en la lista del panel, no en la del navegador (pedido 183).
- Se puede marcar pagado antes de que venza, desde su próximo pago.

**Filtro de Pagados** (Santiago, 2026-11-30, pedido 186): solo por categoría; se quitó el de tipo
de gasto. Los avisos de Inicio que llevan a la mercadería la muestran elegida como categoría.

**«Por categoría»** ocupa todo el ancho (pedido 187). Al tocar una, la ventana muestra solo sus
gastos del mes: no tiene botón para filtrar Pagados (Santiago, 2026-11-30, pedido 189).

## Por pagar (pedido 65, 2026-10-28)

**Se edita antes de pagarlo** (Santiago, 2026-11-30, pedido 185): tocando la fila en Próximos pagos.

| Qué | Qué se cambia |
|---|---|
| De única vez | Fecha de vencimiento, monto, descripción, categoría, proveedor y medio |
| Un pago de un fijo («Solo este pago») | Monto, descripción y medio. La fecha no: con otra, el proceso lo cargaría dos veces |
| De una compra con lo que vino | Fecha de vencimiento, descripción y medio; lo que vino, con «Editar lo que vino» (pedido 190) |

- Editar el próximo pago de un fijo que no venció lo deja ya cargado: los cambios que después se
  hagan en el gasto fijo no lo alcanzan. «No se paga» sigue bloqueado hasta que vence.
- En la base: `20261130120000_editar_por_pagar` (`PG216` ya pagado, `PG217` lo del fijo). Aplicada
  y con su reversa probada **solo en mantecatest**.

Lo que todavía no se pagó y se va a pagar en el corto plazo, como una factura que vence en unos
días, se anota con "¿Ya lo pagaste? Todavía no". Queda con su vencimiento, en Próximos pagos, y
**no cuenta en el resultado hasta que se paga**.

- **Pagado** abre una ventana con la fecha (hoy), el monto y el medio de pago ya completos: se
  confirma o se corrige. El gasto pasa a Pagados con la fecha del pago.
- **No se paga** lo quita, con motivo. Nada se borra.
- Si se anula el gasto de un pago, vuelve a Próximos pagos. El de una compra anula la compra entera, y
  la pantalla lo dice antes (pedido 241).
- Un enlace a un pago («Pagarla») lo abre aunque venza a más de 30 días (pedido 241).
- El proveedor de una compra, o de lo pagado con su saldo a favor, no se cambia (pedido 241).
- Lo vencido queda arriba, en rosa.
- Se paga entero: no hay pagos parciales.

## La mercadería (pedido 118, 2026-11-25)

La compra de mercadería es un gasto de Mercadería. **Lo que vino** (qué llegó, cuánto y a qué
precio, con impuestos, más otros cargos como el flete) es una parte opcional de ese gasto, y
actualiza lo que cuesta cada insumo. Compras dejó de ser una sección: su definición, con lo que
cambió, está en `12-compras.md`.

- La categoría de la mercadería se reconoce por una marca, no por el nombre: se puede
  renombrar, pero no desactivar.
- **La mercadería se carga en Compras** (Santiago, 2026-11-30, pedido 199):
  - Cargar gasto, los fijos y editar ya no ofrecen Mercadería; lo que ya es de Mercadería la
    conserva.
  - Se fueron «¿Qué cargás?» (pedido 192), la carga con lo que vino, «Agregar qué vino» y
    «Recibir».
  - Cada compra queda acá: pagada, en Pagados; con fecha de pago, en Próximos pagos, y se paga
    desde acá.
  - La ficha del gasto de una compra muestra lo que vino, lo pagado y la diferencia, con «Ver la
    compra».
  - La caja sigue anotando la mercadería que paga en efectivo en el turno, sin detalle.
- **Anular** el gasto anula lo que vino y, si era algo por pagar que ya se pagó, también el pago.
  El gasto de la caja se sigue anulando desde la caja; acá se le edita lo que vino.
- A un gasto con detalle no se le cambia el monto a mano: sale de los artículos y los otros
  cargos. Lo pagado cambia solo desde Editar lo que vino, con «Me devolvieron el dinero» o «Ya se
  lo pagué».
- En la lista, «Solo la mercadería» en el tipo de gasto. Cada gasto de Mercadería sin anular va con la fila y la etiqueta en turquesa, tenga o no detalle (pedido 180).
- «Para clasificar» queda para lo viejo, sin «Es una compra»: se elige la categoría y, si es
  Mercadería, el detalle se agrega desde el gasto.
- El encargado y el admin (pedido 231). Caja anota sus gastos como siempre y nunca ve ni carga un
  detalle.
- **Notas de crédito y saldo a favor** (Santiago, 2026-12-13, pedido 223). Una nota de crédito
  resta del total de Mercadería, pero no se cuenta como gasto:
  - Por categoría dice «3 gastos» al lado de la barra y, en el mismo renglón, una píldora verde
    «2 notas» (pedido 224). Su ventana y lo pagado del mes, arriba, dicen «3 gastos · 2 notas de
    crédito».
  - En Pagados, lo que se pagó usando saldo a favor lleva debajo del monto una píldora verde
    «−$36.000,00 de saldo a favor»; al pasar el mouse dice «Usaste $36.000,00 de saldo a favor ·
    pagaste $1.214.000,00» (pedido 224). El monto de la fila sigue siendo el de la compra entera.
    Anulado no la lleva, porque el saldo volvió al proveedor.
  - En la ficha del gasto, el Resumen dice debajo de la fecha «Saldo a favor usado −$36.000,00» y
    «Pagaste $1.214.000,00» (Santiago, 2026-12-14, pedido 225).
  - La nota de crédito de una compra no paga esa misma compra (Santiago, 2026-12-19, pedido 233):
    si se debían $200.000 y vinieron $150.000, se pagan los $200.000 y los $50.000 quedan a favor
    para las otras compras de ese proveedor. La ventana de pago ofrece solo el saldo que se puede
    usar y dice cuánto queda guardado por ser de esa compra. La base también lo rechaza.
- Desde la ficha del gasto de una compra, pagado o por pagar, «Editar la compra» corrige lo que vino
  y vuelve a esa ficha (Santiago, 2026-12-19, pedido 232). Con el gasto anulado dice «Ver la compra».

## Pantallas (pedido 58, 2026-10-27)

### Gastos (`/admin/gastos`)

Una sola pantalla con todo a la vista:

- **Para clasificar**, arriba, solo si hay: los gastos de caja sin categoría, de cualquier
  mes. Se les elige la categoría (y el proveedor, si la categoría lo pide) ahí mismo. Muestra los 3 primeros; «Ver N
  más» despliega el resto (pedido 175).
- **Pagados**: los gastos del mes, con flechas para cambiar de mes (no se pasa del de hoy),
  pastillas Todos, Fijos y De caja, y la categoría, que se aplica sola. Total de lo filtrado sin
  lo anulado, paginado de a 25. Cada fila: fecha, nombre, categoría, proveedor si tiene, medio,
  marcas (Fijo, De caja) y monto; lo anulado dice «Anulado» debajo del monto tachado (la columna
  Estado se fue en el pedido 177). Muestra las primeras 8 filas de la página y «Ver N más» despliega
  el resto (pedido 176); el paginado aparece recién al desplegarla, salvo en una página de 8 o menos,
  y desde la página 2 la lista arranca desplegada. «Buscar un gasto» (pedido 173) lo encuentra por
  descripción, comprobante o proveedor, con o sin tildes, en todos los meses; el total suma lo
  encontrado, y los números de arriba y Por categoría siguen siendo del mes. El encabezado (título,
  mes, buscador, categoría y total) va en verde con letra blanca, para distinguirla de
  Próximos pagos; las filas siguen blancas (Santiago, 2026-11-30, pedido 198).
- **Próximos pagos**: una sola tabla con tres botones (Santiago, 2026-11-29, pedido 171; antes
  había un bloque Gastos fijos aparte). **Por vencer**, de entrada: lo vencido y lo que vence en
  30 días, lo por pagar y el próximo pago de cada fijo activo, del más cercano al más lejano.
  **Gastos fijos**: todo lo de los fijos, sin límite de días, con los pausados al final (sin fecha
  ni pago). **Otros gastos**: lo demás por pagar, sin límite de días: lo de más de 30 días sin
  proveedor antes no se veía en ningún lado. Cada fila con Pagado y, en lo ya anotado, No se paga. Sin la columna Medio (pedido 177): se elige
  al pagar. Cada vista muestra las primeras 8 filas y «Ver N más» despliega el resto (pedido 176).
- **Categorías**, en una ventana: sumar, renombrar, desactivar y reactivar, con "Pide
  proveedor". Desde el pedido 191 (Santiago, 2026-11-30) son tarjetas en dos columnas (una en
  el celular), con «Nueva categoría» arriba, las desactivadas aparte y en gris y «Sin
  clasificar» con candado al final. Tocar una tarjeta cambia la ventana a su formulario, con
  «Volver»; ahí está el interruptor, que se aplica al tocarlo. Al guardar o sumar se vuelve a
  las tarjetas.

En la computadora, Pagados a la izquierda y Próximos a la derecha; en el celular, Próximos
arriba.

### Cargar gasto y Gasto

Un solo formulario (la mercadería va en Compras desde el pedido 199): "¿Se repite?", "¿Ya lo pagaste?" (si no se repite), la fecha con calendario
propio, categoría, proveedor (si la categoría lo pide), monto, descripción, medio y comprobante
(si no se repite). Un gasto pagado no puede tener fecha futura. Con "Todavía no", la fecha se
llama "Vence el", puede ser cualquiera y el medio es opcional (pedido 65).

### Gasto fijo (`/admin/gastos/fijos/[id]`)

Editar, "Próximo pago" con el calendario, pausar y reactivar, y los últimos seis pagos
("Pagos").

## Reglas

1. Un gasto no se borra: se anula, con motivo obligatorio. Lo anulado no cuenta en ningún
   total y sigue en el historial.
2. Un gasto se puede editar, y queda el valor anterior y el nuevo.
3. A un gasto de la caja (de un cierre o anotado en el turno) no se le puede cambiar el monto,
   la fecha ni el medio de pago, ni se anula suelto: cambiaría la caja. Se corrige desde la caja
   o editando el cierre. Sí la categoría, el proveedor y la descripción.
4. Un gasto sin clasificar cuenta en el resultado desde que se crea.
5. Un fijo no se genera dos veces para el mismo período.
6. Un fijo pausado deja de generar. Los gastos que ya generó quedan.
7. Editar un fijo cambia los gastos futuros, no los ya generados. Si cambian el próximo pago o
   la frecuencia, cuenta desde el próximo pago, que tiene que ser después de hoy (`PG208`): no
   se vuelven a cargar meses pasados.
8. Si el día elegido no existe en un mes (el 31 en abril), se genera el último día del mes.
9. Una categoría desactivada no aparece para cargar gastos nuevos y conserva los que tiene.
10. El efectivo de la caja sale por el cierre del día: un gasto a mano o un recurrente no se
    carga con ese medio, porque nunca llegaría a la caja y la dejaría con un faltante. Un gasto
    que ya lo tenía se edita sin cambiárselo (Santiago, 2026-10-12).
11. La misma carga de un gasto o de un fijo mandada dos veces (un toque repetido, un reintento)
    no lo duplica: cada formulario lleva su clave.
12. El proveedor se pide solo en las categorías que lo piden. Un gasto viejo que ya tenía uno lo
    conserva mientras no le cambien la categoría (pedido 58).
13. Lo por pagar no cuenta en ningún total hasta que se paga; el pago cuenta en su fecha.
14. Lo por pagar tiene un solo pago vigente: pagarlo dos veces no lo duplica. Anulado el pago,
    vuelve a estar por pagar.
15. Lo pagado no se quita con "No se paga": se anula el pago. Lo quitado no se paga, pero en los
    últimos 30 días vuelve con «Volver a por pagar», salvo lo de una compra (Santiago, 2026-11-29,
    pedido 172; función `gastos_volver_a_por_pagar`, `PG214` y `PG215`).
16. Un fijo deja un solo por pagar por vencimiento, aunque se haya quitado. Pagarlo antes de
    que venza vale solo para un vencimiento del fijo posterior a hoy.
17. Un gasto pagado con proveedor, si ya hay otro sin anular del mismo proveedor, monto y día,
    no se carga de una: avisa "Ya hay un gasto igual" y ofrece "Cargar igual" (pedido 86). El
    mismo formulario mandado dos veces no cuenta como repetido. Sin proveedor no avisa.
18. "Efectivo" se muestra "Efectivo aparte (no sale de la caja)": plata que no salió de la caja del
    día (pedidos 86 y 184).
19. Lo por pagar de una compra con lo que vino se paga por lo que sumó la compra: el pago no
    lleva otro monto ni se le cambia después (`PG212`), salvo al editar lo que vino (pedido 190). «No se paga» anula la compra entera, con
    lo que vino (revisión de Gastos, Santiago, 2026-11-28, pedido 138).

## Casos de borde

- Un fijo con el monto desactualizado deja por pagar el monto viejo hasta que se edite; se
  corrige al marcarlo pagado.
- El proceso que genera los fijos no corrió un día: al día siguiente deja por pagar lo
  atrasado, con la fecha que correspondía.
- Se quita con "No se paga" el pago de un fijo: no se vuelve a generar para ese período.
- Los gastos que los fijos cargaron pagados antes del pedido 65 quedan como estaban y no se
  vuelven a generar.
- Se desactiva la categoría o el proveedor de algo por pagar: se paga igual.
- Se carga un gasto con fecha de un mes anterior: cuenta en ese mes y cambia su resultado.
- Doble clic en "Guardar": no crea dos gastos.
- Se anula el cierre del que vino un gasto: se define en el módulo de Cierres (un gasto anotado en
  el momento sigue siendo gasto; uno agregado al cerrar queda anulado).

## Qué queda en la auditoría

- Cada alta, cambio y anulación de un gasto, con el valor anterior y el nuevo y el motivo.
- Cada alta, cambio y desactivación de una plantilla recurrente y de una categoría.
- Cada alta y anulación de lo por pagar; lo que deja un fijo figura como hecho por el sistema.

## Fuera de alcance

- Foto del comprobante.
- Pagos parciales, saldos pendientes y cambiar la fecha de un solo pago de un fijo.
- Recurrentes semanales o con otra frecuencia.
- Que Caja cargue o vea gastos.
- Stock: la mercadería cuenta el día que se paga, no a medida que se vende.

## Dónde se aparta de la propuesta

| Propuesta | Acá | Por qué |
|---|---|---|
| Las compras de materia prima no son gastos | Son un gasto de Mercadería, con lo que vino si se quiere | Sin Stock, el costo entra el día que se paga (Santiago, 2026-11-25, pedido 118) |
| Recurrentes mensuales | Mensuales, bimestrales y anuales | Decisión de Santiago |
| Pagos y vencimientos en el flujo de fondos | Lo por pagar con su vencimiento, sin pagos parciales | Decisión de Santiago (2026-10-28, pedido 65) |

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Categorías | Lista inicial que el admin puede cambiar |
| Proveedor | Solo en las categorías que lo piden (Santiago, 2026-10-27) |
| Nombre de los recurrentes | Gastos fijos (Santiago, 2026-10-27) |
| Pantalla | Una sola: Para clasificar, Pagados por mes y Próximos pagos; categorías en una ventana (Santiago, 2026-10-27) |
| Comprobante | Solo el número; sin adjuntos |
| Cómo nacen los fijos | Por pagar el día que vencen; cuentan al marcarlos pagados (Santiago, 2026-10-28; antes, ya contados) |
| Por pagar | Se anota con "¿Ya lo pagaste? Todavía no", se ve en Próximos pagos y cuenta al pagarse, en la fecha del pago (Santiago, 2026-10-28) |
| Marcar pagado | Una ventana con fecha, monto y medio ya completos, para confirmar o corregir (Santiago, 2026-10-28) |
| Frecuencia | Mensual, bimestral y anual |
| Gastos pagados con la caja | Caja los anota en el momento o en el cierre, con su categoría; el admin cambia la categoría o suma el proveedor |
| Corregir un gasto | Se edita, con auditoría |

## Parte técnica

Construido el 2026-10-08 (pedido 27). El detalle está en
`docs/superpowers/specs/2026-10-08-gastos-design.md`.

- **Base:** tablas `categorias_de_gasto`, `gastos_recurrentes` y `gastos`. El admin activo
  lee, carga y cambia lo de su local con RLS; el local y el autor los pone la base y nadie
  borra. Las reglas están en triggers, con códigos `PG201` a `PG206`: categoría disponible,
  Mercadería pide proveedor, proveedor activo (un gasto viejo conserva el suyo), anulado
  cerrado, motivo obligatorio y "Sin clasificar" fija. Cada local arranca con las 7
  categorías y "Sin clasificar".
- **Recurrentes:** `generar_gastos_recurrentes(hasta)` crea cada vencimiento que falte desde
  el primero (el 31 de enero pasa al 28 de febrero y vuelve al 31 en marzo). La corre pg_cron
  todos los días a las 3 de Argentina y el servidor al abrir Gastos, con la clave secreta y
  solo si abre un admin. Lo generado queda a nombre del sistema y se marca "Automático" en
  la lista. Un recurrente reactivado genera desde ese día: lo vencido mientras estuvo
  desactivado no aparece.
- **Totales:** `gastos_total` y `gastos_pagado_por_proveedor` suman sin anulados, con RLS.
- **Montos:** se escriben con coma para los centavos y punto de miles opcional (12.345,50);
  se rechazan el punto decimal, más de dos decimales y el cero.
- **Pantallas:** `/admin/gastos` (filtros por fechas, categoría y proveedor; el mes en curso
  por defecto; total; paginado de a 25), carga, edición y anulación, `/admin/gastos/recurrentes`
  y `/admin/gastos/categorias`.

Con el módulo de Cierres (pedido 28) llegan los gastos pagados con la caja: entran en "Sin
clasificar", marcados "De caja", y la regla 3 quedó en la base (`PC305` y `PC306`). Desde el pedido
105 entran con la categoría que se eligió, con su turno ("De caja · Mediodía 21/11"), y los que se
anotan en el momento aparecen acá antes de que exista el cierre del turno.

Pedido 58 (2026-10-27): la pantalla se rehízo (diseño en
`docs/superpowers/specs/2026-10-27-gastos-desde-cero-design.md`). En la base,
`gastos_recurrentes.clave`, `PG208` en `reglas_de_recurrentes()` y `gastos_total` con `el_tipo`
(migración `20261027210000_gastos_fijos`). Se fueron `/admin/gastos/recurrentes` y
`/admin/gastos/categorias`; llegó `/admin/gastos/fijos/[id]`.

Pedido 65 (2026-10-28): lo por pagar (diseño en
`docs/superpowers/specs/2026-10-28-gastos-por-pagar-design.md`).

- **Base:** tabla `gastos_por_pagar` y `gastos.por_pagar_id`, con un índice único sin los
  anulados. Pagar es cargar un gasto con `por_pagar_id`: un trigger copia los datos de lo por
  pagar.
- **Códigos:** `PG209` (ya no está por pagar), `PG210` (lo pagado no se quita) y `PG211` (no es
  un próximo pago del fijo).
- **Fijos:** `generar_gastos_recurrentes` deja por pagar lo que vence, sin duplicar lo que ya
  estaba cargado pagado.
- **Lectura:** `pagos_pendientes()` lista lo vigente, con RLS.
- **Migración:** `20261028150000_gastos_por_pagar`.

Pedido 223 (2026-12-13), sin migración: `listarGastos` trae `credito_usado_centavos`, y
`resumenPorCategoria` trae `es_nota_de_credito` y cuenta aparte las notas (`notas` en cada
categoría). Los textos salen de `saldoUsadoDelGasto` (`src/lib/gastos/filas.ts`), y de
`gastosYNotas` y `conteoDeLaFila` (`src/lib/gastos/porCategoria.ts`). La píldora sale de `pildoraDelSaldo`
(pedido 224).

## Revisión del 2026-11-28 (pedido 138)

Con la skill `revisar-modulo`. Se corrigió: el pago de una compra que estaba por pagar podía
llevar otro monto, y su gasto cambiarse después (migración `20261128161000_pago_de_compra`, solo
en mantecatest, con su reversa probada; `pagos_pendientes` suma `compra_id`); «No se paga» en
algo de una compra fallaba con un mensaje que mandaba a Compras; el monto de un gasto con lo que
vino se ofrecía para editar; «Pagado en …» no decía que seguía el tipo de gasto filtrado; en el
celular el mes de Pagados apretaba el título; el «Cómo funciona» no contaba los números de arriba,
Por categoría, el bloque de fijos ni los colores de lo que vence.

Queda: la Mercadería sigue ofreciendo su interruptor de desactivar en Categorías (la base lo
rechaza con `PG213`), porque otra sesión estaba cambiando esa pantalla; la lógica y el mensaje
ya están (`seDesactiva`, `mercaderiaFija`).

## Ideas de avisos

Ofrecidas el 2026-11-28 (ninguna elegida todavía):

1. Un gasto fijo que se pagó dos veces seguidas por otro monto: actualizar el fijo.
2. Una categoría que en el mes ya gastó bastante más que su promedio de los tres meses anteriores.
3. Gastos cargados hoy con fecha de un mes anterior: cambian el balance de ese mes.
4. Un gasto suelto del mismo monto y categoría que un fijo, en el mismo mes: posible pago doble.
