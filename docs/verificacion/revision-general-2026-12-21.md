# Revisión general del sistema (2026-12-21)

Pedida por Santiago: «analiza todo el sistema en profundidad y detecta si algo no funciona o si algo
no es lógico». **Detecta y no arregla**: nada de lo que está acá se cambió. Los números son los de la
lista que se le pasó; él elige cuáles se hacen.

- **Contra qué:** la base de pruebas, con la aplicación de `main` en `6731b79`. La base real, solo
  lectura. La carta publicada se miró como la ve un cliente.
- **Cómo se comprobó cada punto:** `pantalla` (se repitió en el navegador), `base` (se repitió con
  SQL, dentro de una transacción que se deshace) o `código` (solo leído: va marcado).
- **Severidad:** 🔴 no se puede hacer o deja mal la plata · 🟠 falla en un caso real · 🟡 confunde ·
  🔵 detalle.
- **Datos reales afectados:** ninguno. La real tiene 0 ventas, 0 cierres y 0 gastos vigentes.

---

## No funciona

### 1 · 🔴 Vender: las facturas con el precio cambiado no se pueden cobrar
- **Qué pasa:** una docena surtida con «Cambiar precio» da «Los pagos no suman el total. Revisá cómo
  se cobra.» y no se guarda nunca. Con un producto común, el mismo cambio sí se cobra. Pasa igual al
  editar una venta. Desde el pedido 226 todas las facturas se venden surtidas, y «Cambiar precio» es
  lo que la ayuda manda usar para Pedidos Ya.
- **Cómo se repite:** Vender › Facturas › Docena › Cambiar precio con motivo › Cobrar › Efectivo.
- **Causa:** `supabase/migrations/20261127233000_formas_apagadas.sql:172-229`: la rama de lo surtido en
  `ventas_renglones_del_mostrador` no lee `precio_especial` y cobra el del menú.
- **Propuesta:** que la rama surtida respete ese precio, como la de los productos comunes. Lleva migración.
- **Comprobado:** pantalla.

### 2 · 🔴 Vender sin internet: una venta rechazada traba a todas las de atrás
- **Qué pasa:** dos ventas cobradas sin conexión ($23.000). Mientras tanto cambia el precio de la
  primera. Al volver internet no entra ninguna de las dos, aunque la segunda está bien. El cartel no
  deja corregirla ni descartarla, y no dice cuál es.
- **Causa:** `src/app/admin/(panel)/vender/SinMandar.tsx:14-22` corta en el primer rechazo. El cartel
  vive solo en Vender: Cargar cierre no avisa que hay ventas sin mandar. La cola
  (`src/lib/vender/cola.ts`) no guarda quién las cobró.
- **Propuesta:** seguir con las demás; a la rechazada, mostrarla con «Corregir» y «Descartar»; avisar
  en Cargar cierre antes de guardar; guardar quién cobró.
- **Comprobado:** pantalla.

### 3 · 🟠 Vender: los descuentos y la balanza cobran otra cosa sin avisar
- **Descuentos:** «7,5» % no descuenta nada; «7.5» descuenta 75 %; 100 % dice «Sumá al menos un
  producto.»; un «Total final» mayor que el total no hace nada; un 10 % sin motivo cobra el total
  entero, con el botón habilitado. Al editar solo el medio de una venta pesada cobrada a $3.300, queda
  en $3.392,40, sin el descuento.
- **Causa:** `src/lib/vender/descuento.ts:20-26` saca los puntos y pide un entero; si algo no va,
  devuelve nada y `vender/Cobro.tsx` no lo mira. Al editar, `src/lib/ventas/edicion.ts:170`
  (`descuentoDeLaVenta`).
- **Balanza:** borrar 250 y escribir 300 deja 1.300 g ($17.160). `vender/Balanza.tsx:54` (`|| 1`).
- **Propuesta:** aceptar decimales con coma; no dejar confirmar con un descuento a medio escribir y
  decir qué falta; dejar el campo de gramos vacío mientras se escribe.
- **Comprobado:** pantalla.

### 4 · 🔴 Caja: lo anotado en un turno que no vendió se pierde
- **Qué pasa:** se anota un retiro o un gasto a la mañana y ese mediodía no hay ventas. Pasada la hora,
  la caja salta a la noche: lo anotado ya no se ve, el cierre de la noche no lo suma (faltante falso de
  $15.000 en la prueba) y nadie pide el cierre del mediodía.
- **Causa:** `caja_estado_del_turno` y `cierres_turnos_pendientes`
  (`20261119130100_traba_del_cierre.sql:116` y `:256`) miran solo si hubo ventas.
- **Propuesta:** que lo anotado en un turno sin ventas pase al turno siguiente.
- **Comprobado:** base.

### 5 · 🔴 Caja: después del cierre de la noche, la caja queda encerrada
- **Qué pasa:** al guardar el cierre de la noche, a quien está con el rol de caja le tapa todo la
  ventana «La caja de hoy ya cerró. Mañana se vuelve a vender.», sin botones. No ve el resultado del
  cierre que acaba de cargar, ni sus ventas, ni puede tocar Salir.
- **Causa:** `src/lib/caja/dondeTraba.ts:6` traba a la caja en todas las pantallas menos Cargar cierre,
  y `src/components/caja/VentanaDelCierre.tsx` no pone botones cuando la caja ya cerró. Fue una decisión
  al construir (pedido 98), con test. Contradice `06-cierres-de-caja.md` («Al guardar, lleva al detalle
  del cierre con el resultado») y el pedido 231.
- **Propuesta:** con la caja cerrada, trabar solo Vender.
- **Comprobado:** pantalla.

### 6 · 🟠 Cierres: carteles que se contradicen
- **a)** Si lo único que no da es un tipo de venta (por ejemplo Pedidos Ya), la ficha y Control dicen
  «Con diferencia», la columna Diferencia dice «Sin diferencia» y Reportes dice «Cierra» y «Todos los
  cierres cerraron». `src/lib/reportes/caja.ts:59-81` no lee los controles por tipo.
- **b)** La ficha de un cierre ya cargado dice «Mediodía · 15/12 · sin cerrar todavía».
  `ventasDelTurno` (`src/lib/ventas/consultas.ts`) no trae `cierre_id` y
  `src/lib/ventas/cortesDeTurno.ts:18-20` lo toma como sin cerrar.
- **c)** Al cargar la noche con el mediodía cerrado, el fondo dice «Viene del cierre del (hoy): el día
  anterior no tiene cierre cargado». Es falso y sale todas las noches. `src/lib/caja/fondo.ts:27`.
- **Propuesta:** un solo criterio de «cierra» en las tres pantallas; traer `cierre_id`; aceptar el
  mediodía del mismo día como el cierre anterior.
- **Comprobado:** a) base y funciones reales; b) y c) pantalla.

### 7 · 🟠 Cargar cierre: cambiar el turno o la fecha borra lo contado
- **Qué pasa:** con los medios ya contados, tocar «Noche» u otra fecha deja todo en 0, sin avisar.
- **Causa:** `src/app/admin/(panel)/caja/Carga.tsx:105-111` abre la pantalla de nuevo.
- **Propuesta:** conservar los medios, lo que queda y el comentario; cambiar solo lo que es del turno.
- **Comprobado:** pantalla.

### 8 · 🟠 Ventas: editar una venta toca lo que no se tocó
- **a)** En una venta con «Facturas surtidas», guardar cualquier cambio pisa el costo guardado con el de
  hoy (en la prueba, de $1.234,56 a $2.034,64), y cambia la ganancia de meses pasados. Un producto común
  lo conserva. `ventas_costos_anteriores` (`20261128200000_costos_lo_de_la_verificacion.sql:158`)
  filtra `producto_id is not null`. Contradice `05-ventas.md`, regla 3 (pedido 147). Base.
- **b)** Si la venta tenía un precio a mano, pide «Motivo del precio cambiado» obligatorio y no lo
  guarda: queda el motivo de la edición. `src/lib/ventas/edicion.ts:33`. Pantalla.
- **c)** Si el tipo de venta se desactivó, no queda ninguno marcado y al guardar dice «Esa venta no está
  disponible. Recargá la página.» `src/lib/ventas/escritura.ts:35` (PV316). Pantalla.
- **Propuesta:** conservar el costo de lo surtido; guardar el motivo que se escribe; mostrar el tipo
  viejo como «(desactivado)» y dejar guardar con él.

### 9 · 🔴 Anular o corregir un pago o una compra deja mal lo que se debe
- **a) Duplica:** deuda de $100.000, pago de $40.000 y se anula ese pago. En Próximos pagos › Otros
  gastos queda «No se paga · $60.000 · Volver a por pagar»; al tocarlo se debe $160.000.
  `quitadosRecientes` (`src/lib/gastos/pagos.ts:114-130`) no saca lo que quedó de un pago en parte.
- **b) Queda viva:** compra pagada de $10.000, corregida a $12.000 con «Lo pago después». Se anula la
  compra y los $2.000 se siguen debiendo. `compras_anular_lo_suyo`
  (`20261219120000_nota_de_la_misma_compra.sql:190`) no mira `diferencia_de`.
- **c) Desaparece:** compra de $100.000 con $40.000 pagados. Corregir solo el número de factura obliga a
  resolver «Vino $60.000 más de lo que pagaste», que no es cierto. Con «Ya se lo pagué» el pago pasa a
  $100.000 y se debe $0. `pagadoAparte` (`src/lib/compras/edicion.ts:81`) y
  `compras_resolver_diferencia`.
- **d) Dice una cosa y hace otra:** la ficha del pago de una compra dice «Si lo anulás, vuelve a
  Próximos pagos», y anula la compra entera. La regla de `04-gastos.md` es que anula todo: está mal el
  texto. `gastos/[id]/PartesDelGasto.tsx:11` y `:42`.
- **Propuesta:** a) y b) sacar o anular también lo que quedó colgado; c) no pedir nada si el total no
  cambió; d) corregir el texto.
- **Comprobado:** pantalla los cuatro.

### 10 · 🟠 Saldo a favor de un proveedor
- **a)** Nueva compra ya no avisa que el proveedor te debe ni deja usar ese saldo al pagar en el momento
  (pedido 203). Desde el 229 lo que te deben son notas de crédito, y `teDeben`
  (`src/lib/inicio/lecturasDeProveedores.ts:165-178`) busca solo lo viejo. El aviso de Inicio usa la
  misma lectura. Código.
- **b)** Con una nota de $36.000 ya usada en un pago, cambiarle el proveedor al pago deja $36.000 a
  favor en uno y −$36.000 en el otro. Pantalla.
- **Propuesta:** leer el saldo de las notas; no dejar cambiar el proveedor de un pago hecho con saldo.

### 11 · 🟠 Compras: trabas al cargar y al editar
- **a)** Con un artículo a $0 (bonificación, regla 6 de `12-compras.md`) no deja guardar ningún cambio:
  «Escribí el monto en pesos…». Y al cargar, un precio olvidado pasa como $0 sin avisar.
  `src/lib/compras/esquemas.ts:10-17`. Pantalla.
- **b)** Al cambiar el artículo de un renglón queda el precio del anterior.
  `precioAlElegir` (`src/lib/compras/pantalla.ts:108-117`). Función real.
- **c)** El número de factura anotado al editar la compra no llega a Gastos (columna Factura «—»). Pantalla.
- **d)** Corregir solo la factura pasa la nota de crédito a la fecha de hoy: del 10/12 al 21/12. Puede
  cambiarla de mes. Pantalla.
- **e)** El pago de una compra deja cambiar el proveedor: el gasto queda con uno y la compra con otro. Pantalla.
- **f)** Anulada sola la nota de crédito de una compra, la compra sigue diciendo que la tiene. Base.
- **Propuesta:** aceptar $0 y avisar si un precio quedó vacío; limpiar el precio al cambiar de artículo;
  llevar la factura al gasto; conservar la fecha de la nota; no dejar cambiar el proveedor desde el gasto.

### 12 · 🟠 Pagos a proveedores
- **a)** «Pagarla» no abre el pago si vence a más de 30 días. Pantalla.
- **b)** A un proveedor desactivado no se le puede pagar una parte: «No pudimos guardar el pago. Probá de
  nuevo.» Pantalla.
- **c)** «Pagar deuda» anota siempre la fecha de hoy y no deja elegirla
  (`proveedores/[id]/PagarDeuda.tsx:171`). El diseño del 227 pedía la fecha. Pantalla.
- **d)** En la compu, lo que queda de un pago en parte dice solo «Compra … $50.000»; en el teléfono sí
  dice «Faltan $50.000 de $80.000 · proveedor». Pantalla.
- **e)** Anular un pago en parte cuyo resto ya se pagó da un mensaje genérico: falta el texto de PG232
  («Primero anulá el pago de lo que quedaba»). Pantalla.
- **f)** Después de corregir una compra, «Mandar el pedido» manda lo que llegó, no lo que se pidió
  (`src/lib/compras/pantalla.ts:11-16`). Función real.

### 13 · 🟠 Carta pública: cinco cafés muestran el precio sin el tamaño (pasa hoy)
- **Qué pasa:** Espresso doble $3.800 (solo Mediano) y Café con leche frío $5.200, Capuccino $6.100,
  Submarino $4.300 y Mocaccino $6.500 (solo Grande). Los demás dicen Mediano y Grande.
- **Causa:** `src/lib/menu/publico.ts:69-87`: la forma se escribe solo si el producto tiene más de una.
- **Propuesta:** escribirla siempre que la categoría se venda en más de una forma.
- **Comprobado:** en la carta publicada, el 21/12, y con los datos de la real.

### 14 · 🟠 Precios y costos que cambian solos
- **a)** Doble toque en «Aplicar aumento»: se aplica, pero la pantalla queda en «Los precios cambiaron
  mientras mirabas. Revisá los cambios de nuevo.» con el botón listo para aplicarlo otra vez.
  `src/lib/menu/useAumento.ts`. Pantalla.
- **b)** Pasar una receta a «por tamaño» copia los insumos de la tanda entera con «Rinde 1»: la unidad
  pasó de costar $375 a $15.000. `src/lib/costos/formulario.ts:5-31`. Pantalla. En la real, 0 casos.
- **c)** Un producto que vuelve a su categoría anterior recupera su precio viejo: la pantalla dice
  «Vacío usa el de …: $1.500» y Vender cobra $700. `src/lib/menu/esquemas.ts:145-157` y
  `usePreciosSegunCategoria`. Pantalla. En la real, 0 casos.
- **Propuesta:** a) apagar el botón mientras guarda; b) copiar los insumos divididos por lo que rinde;
  c) apagar el precio propio viejo al cambiar de categoría.

### 15 · 🟡 Errores que no explican qué pasó
- **a)** «Guardar receta» sin insumos no hace ni dice nada. `costos/productos/[id]/FormularioDeReceta.tsx:177`. Pantalla.
- **b)** Guardar la categoría mientras sube la foto la pierde sin aviso. `src/lib/menu/useSubidaDeFoto.ts`. Pantalla.
- **c)** Cambiar la medida de un insumo que está en una receta dice «No pudimos guardarlo» sin el motivo:
  falta el texto de PI303 en `src/lib/materia-prima/escritura.ts:25-34`. Pantalla.
- **d)** Con la sesión cerrada en otra pestaña, cobrar dice «Sin conexión». La venta no se pierde: entra
  al volver a ingresar, pero a nombre de quien ingrese. Cargar un gasto dice «Se cortó la conexión» y no
  guarda. Pantalla.
- **e)** En una pantalla de 1280×720, el mensaje de rechazo al cobrar o al editar queda tapado por la barra
  «A cobrar», y en el teléfono se lee solo la primera línea (`vender/Cobro.tsx:68`). Desde 1366×768 se ve. Pantalla.
- **f)** Si el tipo de venta se apaga con el cobro abierto dice «Revisá la conexión»: faltan PV313, PV316
  y PV323 en `src/lib/vender/escritura.ts:18-28`. Si se desactiva un producto de la cuenta, pide
  sacarlo cuando ya salió solo, y no dice cuál. Pantalla.
- **g)** Al cambiar la contraseña, cualquier falla dice «Tu contraseña actual no coincide».
  `src/lib/usuarios/cuentas.ts:36-58`. Código.

### 16 · 🟡 Permisos a medias
- **a)** El encargado no aparece en los filtros por persona de Ventas y Cierres.
  `src/lib/caja/consultas.ts:287` pide solo caja y admin. Código.
- **b)** La caja ve «Anular» en ventas de un turno ya cerrado y recién después de escribir el motivo se
  lo rechaza: `COLUMNAS_DE_VENTA` (`src/lib/ventas/consultas.ts`) no trae `turno`. Pantalla.
- **c)** La caja abre una venta y «Cargó» sale vacío, sin el historial de ediciones: salen de Auditoría,
  que no puede leer. Pantalla.

### 17 · 🟠 Panel: si falla un numerito rojo, se cae la pantalla entera
- **Qué pasa:** al admin y al encargado, los números rojos del menú se calculan en cada pantalla. Si una
  de esas lecturas falla, sale «No pudimos mostrar esta pantalla», también en Vender. Pasó durante la
  prueba, a las 04:55, con un corte de unos segundos de la base de pruebas. En la real, las 4 cuentas
  son admin.
- **Cuánto pesa (en desarrollo):** Vender hace 50 consultas y tarda 1,6 s como admin; 6 y 0,5 s como caja.
- **Causa:** `src/lib/acceso/servidor.ts` (`pendientesDelLocal`), en el marco de todas las pantallas.
- **Propuesta:** que esos números carguen aparte, y que si fallan no se vea el número y nada más. Es la
  propuesta que quedó sin respuesta después del pedido 235.
- **Comprobado:** pantalla y registro del servidor.

---

## Funciona, pero no es lógico

### 18 · 🟠 Corregir el medio de pago de una venta la vuelve a cobrar al precio de hoy
- **Qué pasa:** venta de $18.000; sube el menú; se corrige solo el medio y queda en $21.600, sin avisar.
  Descuadra el cierre de ese día. Si un producto ya no está en el menú, sale de la venta.
- **Está escrito así** en `05-ventas.md`, regla 3 (pedido 102). El costo, en cambio, se conserva (147).
- **Propuesta:** conservar el precio de lo que no se tocó; precio de hoy solo para lo que se agrega.
- **Comprobado:** pantalla.

### 19 · 🟡 Las facturas sueltas salen más que el paquete siguiente
- Con los precios reales: 5 cuestan $17.500 y 6, $14.000; 9, 10 y 11 cuestan $24.500, $28.000 y $31.500 y
  la docena, $22.000; 17 cuestan $39.500 y 18, $36.000.
- `05-ventas.md` dice cuándo se junta, pero no habla de este salto.
- **Opciones:** (a) dejarlo; (b) avisar «con una más pagás menos»; (c) no cobrar nunca más que el paquete
  siguiente. **Sugerencia:** (b), que no toca los precios.
- **Comprobado:** función real con los precios de la real.

### 20 · 🟡 La caja puede cerrar la noche a cualquier hora
- **Qué pasa:** con el mediodía cerrado o sin ventas, la caja puede guardar el cierre de la noche a las
  16:05. Desde ahí nadie vende hasta mañana, y solo el encargado o el admin lo deshacen.
- **Propuesta:** si falta para la hora, preguntar «Todavía no son las 23. ¿Cerrás la caja de hoy?».
- **Comprobado:** base.

### 21 · 🟡 Compras pagadas: corregir un monto mal cargado y ver cuánto se debe
- **a)** Una compra pagada por $320.000 que eran $32.000: la única salida es «Me dieron una nota de
  crédito» de $288.000, que no existe. Viene de lo decidido el 10/12. Propuesta: sumar «Lo cargué mal».
- **b)** La misma compra por pagar, con una nota de crédito, dice $30.000 en Compras y $60.000 en Gastos y
  en la ficha del proveedor (que aparte muestra $30.000 a favor). `src/lib/compras/resumenDelMes.ts`.
- **c)** «Marcar como pago» por menos del total da todo por pagado (decidido en el 227) y la ventana no lo
  dice. Propuesta: una línea que lo aclare.
- **Comprobado:** a) y b) pantalla; c) código.

### 22 · 🟡 Auditoría: difícil de leer, y el encargado ve de más
- **a)** Editar una venta muestra código y centavos (`{"medio":"efectivo","monto_centavos":250000}`) y «Tipo
  de venta: Local → Local».
- **b)** Cada compra dice «Compra cargada — Total: $0,00» y deja 6 registros por un renglón.
- **c)** Una venta anulada no dice cuál ni de cuánto, y no tiene enlace. «Precio modificado — Monto: $1 →
  $2» no dice de qué producto.
- **d)** «Tipo de venta bajao» (`src/lib/auditoria/detalle.ts:145-164`) y nombres internos
  («rinde_preparacion: 5 → 6»).
- **e)** Una venta con descuento sale además como «Venta modificada».
- **f)** «Ver qué se editó» dice «No cambió nada de lo que se ve acá» si solo cambió el tipo de venta; si
  cambió un precio muestra «1 × Budín → 1 × Budín».
- **g)** El encargado lee ahí lo que el resto del panel le esconde: los recargos (67 registros en la base
  de pruebas), las cuentas (122) y el costo de cada producto vendido (4.464). El 231 le da Auditoría (punto 1,
  «se cambia en una línea si Santiago prefiere») y le saca los márgenes y Usuarios: hay que elegir. Los
  recargos, además, la base se los deja leer directo (`configuracion_de_costos`). Base.
- **Comprobado:** pantalla y funciones reales.

### 23 · 🟡 Avisos de Inicio que fallan o no ayudan
- **a)** Un turno sin cierre de hace dos días o más no se avisa nunca más (9 en la base de pruebas). En
  Control de cierres sale solo si se elige ese período.
- **b)** Pagar juntas varias deudas iguales avisa «N pagos parecen cargados dos veces».
- **c)** Un pedido incompleto sigue diciendo «reclamalo» aunque ya se cargó su nota de crédito, y los 7
  días se cuentan desde el pedido, no desde que llegó.
- **d)** «(preparación) está en tus recetas y no tiene precio» lleva a una ficha donde no se arregla.
- **e)** Con varios casos, el aviso no dice cuáles; al encargado, nunca.
- **f)** Con pérdida dice «te queda el 0 % de lo que vendiste».
- **g)** Después de sacar un aviso con el tacho, el número del menú puede quedar mal.
- **h)** «Ver gastos» abre el mes actual aunque los pagos sean del anterior; «N turnos sin cierre» del
  Balance lleva a un reporte donde no se cargan. Código.

### 24 · 🟡 Menú y materia prima
- **a)** El tacho de una forma de venta no pregunta, y si se la vuelve a agregar es otra: se pierden sus
  precios propios, sus recetas y su packaging. Pantalla.
- **b)** Un insumo que está solo en una preparación dice «En recetas 0» y «Ninguna receta lo usa todavía»
  (Crema de leche, Harina 0000, Esencia de vainilla). Pantalla.
- **c)** «En qué se mide» se puede cambiar aunque el insumo tenga compras o esté en una preparación, contra
  la regla 3 de `10-materia-prima.md`: cambia el sentido de todas sus cantidades. `insumos_reglas` mira solo
  las recetas de productos. Base.
- **d)** Una preparación no se puede sacar; dice «Rinde 12 unidad» y el costo sale por gramo. Pantalla.
- **e)** Una preparación con un insumo desactivado muestra ese renglón vacío; «Recetas que lo usan» lleva a
  «No encontramos esta página» si el producto está desactivado. Pantalla.
- **f)** Volver a activar lo que vendía un proveedor viejo cambia el costo del insumo, si nunca se compró. Base.

### 25 · 🔵 Detalles menores
**Vender y Ventas**
- Un precio a mano con centavos («4.500,50») vuelve callado al del menú.
- El buscador no encuentra «cafe» si se escribe sin tilde.
- «1 productos» en la ficha de una venta.
- Al editar, un «Total final» pasa a decir «Descuento fijo».
- Al filtrar por un medio, la fila muestra solo ese medio con el total entero.
- Si falla una lectura del estado del turno, no vuelve a preguntar hasta cambiar de pantalla (código).

**Gastos y Compras**
- La ficha de un gasto fijo muestra como próximo pago uno que ya se adelantó.
- «Pagado aparte» muestra el monto entero aunque se haya pagado una parte (código).
- Reportes cuenta las notas de crédito como gastos: 41 contra 35 gastos y 6 notas.
- En la lista de notas de crédito, cada nota dice «A favor hoy» con el saldo de todo el proveedor.
- La pastilla «−$40.000 de saldo a favor» pisa la flecha de la fila.
- Título mal armado: «No se paga: se anula la compra de Compra a …».

**Menú, Costos y Reportes**
- Al editar una categoría, los precios salen sin puntos: $20000 (`src/lib/menu/panel.ts:236`).
- «1 precios cambian»; la vista previa del aumento sale desordenada y cuenta los que el redondeo deja igual.
- «N productos vendidos sin costo» cuenta renglones: 797 contra 35.
- La barra de Recargo sale siempre llena y verde, también con pérdida.
- «Ocultos o sin precio» cuenta dos veces lo que no tiene precio.
- Un producto de una categoría oculta dice «En la carta».
- «Mes a mes» corta el último mes si el período es personalizado, y no lo dice.
- «Cobrado por debajo del menú» compara con el menú de ahora, no con el del momento (código).
- Si alguien que vendió vuelve a «Pendiente», sus ventas dicen «Cobró el sistema» (muy raro).

**Textos de ayuda**
- La de Materia prima manda a cargar la compra en Gastos; es en Compras (`ayudasDeCompras.ts:119` y `:148`).
- Tres ayudas no nombran al encargado (`ayudasDeControl.ts:79` y `:88`, `ayudasDeLaBase.ts:267`) y una le
  explica ajustes que no tiene (`ayudasDeCaja.ts:103`, `:110` y `:117`).

**Aspecto en el teléfono**
- «Personalizado» cae a un segundo renglón dentro del óvalo de Hoy, Semana y Mes.
- En Cierres, con dos diferencias, las pastillas quedan centradas y no alineadas.
- En Reportes › Ventas las fechas del eje quedan pegadas («01/1203/12»).
- En Proveedores se ven dos montos sin decir cuál es lo pagado y cuál lo que se debe.
- Dos listas mal armadas para lectores de pantalla: Inicio y la ficha de un cierre.

**Más adelante**
- Al mirar más de 100 días de cierres juntos, los controles por tipo se cortan en 1.000 filas y algunos
  cierres se verían «sin diferencia». Lo primero que se pierde es Pedidos Ya. Hay que leerlos por tandas
  (`src/lib/caja/consultasDeTurnos.ts:147-154`).

---

## Antes de arrancar con ventas reales (son datos, no código)

- **A.** Hay dos tipos de venta casi iguales: «Local», que es el del sistema y no se controla, y «en el
  local», que se controla en el cierre («Facturado en en el local»). Conviene dejar uno.
- **B.** Restos de prueba: el producto «factura prueba» (activo y oculto), la preparación «crema pastelera
  prueba» y la receta de Carasucia, que usa «insumo prueba».
- **C.** 37 de los 39 productos no tienen receta: sin eso, Costos y la ganancia salen vacíos.
- **D.** Respaldos: según lo anotado en noviembre, la base real está en el plan gratuito de Supabase, sin
  copias de seguridad. No se pudo comprobar desde acá.
- **E.** `01-usuarios.md:174-178` deja sin decidir el límite de ingresos (30 cada 5 minutos, compartidos por
  todo el local).

## Lo que está bien

- Un día entero simulado: dos turnos, dos medios, descuento, venta anulada, retiro, ingreso y gasto. El
  esperado, la diferencia, el fondo de la noche y los totales de todos los reportes dan igual.
- Los totales de Reportes coinciden con la cuenta directa en 5 meses; 2.180 ventas del mostrador cuadran
  (renglones, menos descuento, igual a pagos).
- Compras: lo pagado más lo que se debe da lo comprado. Los saldos a favor suman bien.
- Permisos: cada rol recibe lo que le toca en pantallas, acciones y base, salvo lo del punto 22 g.
- El doble toque en Cobrar no duplica. Los gastos fijos no se duplican ni se saltean.
- Todas las pantallas del admin (57), del encargado (56) y de la caja (10), y la carta, en compu y en
  teléfono; las del invitado, en teléfono: ninguna caída ni desborde.
- Pruebas automáticas de Ventas, Caja, Cierres, Acceso y permisos: 85 en compu y 81 en teléfono, en verde.
  Una falló por un corte de la base de pruebas y pasó al repetirla.

## Revisado y descartado

- Clave repetida al editar una venta vieja con facturas sueltas: la real no tiene y las nuevas no nacen así.
- Fechas futuras en «Pagar deuda» y en las notas de crédito: se rechazan.
- Vender un producto oculto de la carta: es a propósito.
- Que la caja cargue cierres de días anteriores: regla 10 de `06-cierres-de-caja.md`.
- La franja a la derecha y al pie en las capturas: es de la captura, no de la pantalla.

## Lo que no se pudo probar

- El sistema publicado por dentro, con una cuenta: la base real no se toca. El código es el mismo.
- Un teléfono de verdad: se probó con su tamaño de pantalla.
- Varias cajas vendiendo a la vez desde equipos distintos.
- El plan y los respaldos de Supabase.
