# Cierres de caja

Módulo 11 de `PROPUESTA.md`. Séptimo paso del orden de construcción.

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo hoy: se acordó con
Santiago el 2026-10-06 y se puso al día el 2026-11-21, cuando revisó el módulo y pidió que el
documento diga cómo funciona. Desde el pedido 89 (2026-11-18) las ventas se cargan en el sistema
en el momento de cobrar, sin Fudo. La parte técnica se escribe al construirlo.

## Para qué

Que cada mañana el dueño sepa si la caja de ayer cerró, por cuánto no, y en qué medio de
pago está la diferencia.

## Quién lo usa

| Quién | Qué hace acá |
|---|---|
| Caja | Vende en el mostrador (ver `05-ventas.md`), anota lo que sale o entra de la caja durante su turno, carga el cierre de su turno y ve los de todo el local (pedido 231) |
| Encargado | Lo mismo que el admin, menos los ajustes de caja (pedido 231) |
| Admin | Ve todos, los revisa, los edita y los anula. También puede cargar uno y anotar lo del turno |

## Qué se carga

| Dato | Detalle |
|---|---|
| Fondo inicial | Con cuánto efectivo arrancó la caja |
| Efectivo contado | Lo que hay en la caja al cerrar, fondo incluido |
| Un monto por cada otro medio de pago | Tarjeta de crédito, tarjeta de débito, QR y transferencia |
| Retiros | Efectivo que se sacó de la caja durante el turno. Monto y quién lo retiró |
| Ingresos | Plata que se metió en la caja durante el turno, como el cambio. Monto y de dónde vino (pedido 105) |
| Gastos pagados con la caja | Monto, qué se pagó y la categoría (pedido 105) |
| Queda en la caja | Con cuánto efectivo se deja la caja para el turno siguiente. No puede ser más que el efectivo contado |
| Tipos de venta que se controlan | Por cada tipo de venta que el admin dejó con «Se controla en el cierre» en Tipos de venta (PedidosYa, Mayorista o el que sea; nace prendido y Local no se controla, pedido 126): cuánto facturó según su propio sistema (pedido 99). La cantidad de ventas se sacó (Santiago, 2026-11-29, pedido 166): los cierres viejos que la tienen la conservan, también al editarlos |
| Comentario | Opcional, hasta 500 caracteres. Se escribe antes de guardar |

## Cómo se calcula

Lo esperado lo calcula siempre el servidor.

- **Efectivo esperado:** fondo inicial, más las ventas en efectivo, más lo que entró a la caja
  (ingresos), menos los retiros, menos los gastos pagados con la caja.
- **Esperado de cada otro medio:** las ventas cobradas con ese medio.
- **Diferencia:** lo declarado menos lo esperado, por cada medio. Negativa es faltante;
  positiva, sobrante.
- **Tipos de venta controlados:** lo facturado según su propio sistema contra lo cargado de ese
  tipo en el turno. Si la plata no da, el cierre queda con diferencia; en un cierre viejo con la cantidad anotada, también si la cantidad no da.

Hay dos turnos por día, Mediodía y Noche, cada uno con su cierre (pedido 98). Las ventas de un
cierre son las de su día y su turno cobradas en la caja del local, es decir, las del mostrador, y
cada una suma al medio con que se cobró. Una venta de PedidosYa o de Shopify cobrada en efectivo
entra a la caja como efectivo; si se cobró con transferencia, débito u otro medio, se compara con
ese medio (Santiago, 2026-11-21). Con dos medios, cada parte suma a su medio.

Las ventas anuladas no suman a ningún esperado.

## Estados de un cierre

Rediseño del 2026-10-28 (pedido 66): dos estados y uno para lo que falta. El estado **no se
guarda**: se calcula siempre al mostrar, contra las ventas del día en ese momento.

| Estado | Qué significa |
|---|---|
| Cierra | La diferencia de cada medio con las ventas del día está dentro de la tolerancia, y cada tipo de venta controlado da |
| Con diferencia | Algún medio supera la tolerancia (sin ventas ese día, lo esperado es $0), o algún tipo de venta controlado no da |
| Pendiente | Un turno que vendió en la caja, ya pasada su hora de cierre, todavía no tiene cierre (pedido 98). Un turno sin ventas no queda pendiente |
| No abrió | El admin marcó que ese día el local no abrió: no es pendiente ni avisa en Inicio (pedido 85) |

Un cierre anulado no es un estado: queda en el historial con su motivo, pero no figura en la
lista del control. «Revisado» ya no existe.

«Esperando ventas» ya no existe (pedido 89). Lo había sumado el pedido 84, mientras las ventas
entraban por el Excel de Fudo días después. Ahora se cargan en el momento de cobrar, y todo
cierre tiene resultado desde que se guarda.

## Pantallas

### Anotar durante el turno: «Turno abierto» (pedido 105)

- Es un bloque arriba de Cierres (Caja) y de Control de cierres (encargado y admin). Muestra lo anotado en
  el turno que está abierto, con la hora y quién lo anotó.
- Tiene tres botones: **Retiro** (monto y quién retiró), **Ingreso** (monto y de dónde vino) y
  **Gasto con la caja** (monto, qué se pagó y la categoría, que es obligatoria).
- El gasto es un gasto: aparece enseguida en Gastos, con medio «Efectivo de la caja» y marcado
  «De caja» con su turno. El retiro y el ingreso quedan en la caja.
- Cada cosa anotada se puede anular, con motivo, mientras el turno no tenga su cierre. Anula
  quien la anotó o el admin, y «Anular» sale solo en lo que quien mira puede anular (pedido 126).
  Después se corrige editando el cierre.
- Si la caja de ese turno ya cerró, no se anota (el cierre se corrige editándolo). Con la caja de
  hoy cerrada, los tres botones no aparecen y el bloque lo dice (pedido 126).
- Mientras se posterga el cierre, lo anotado queda en el turno que se está por cerrar.
- Caja ve acá lo que se anotó en el turno; lo vendido está en Ventas (pedido 231).

### Cargar el cierre (`/admin/caja`), pensada para el celular

- Arriba, bien visible: «Lo cargás como {nombre}: el cierre queda a tu nombre» y «¿No sos vos?».
- Todo en una sola pantalla, en bloques: Qué cierre (fecha y turno), Lo que hay en la caja, Lo que
  entró, Lo que salió, Queda en caja, Tipos de venta (si hay alguno controlado) y Comentario. A la
  derecha va lo que se lleva contado, solo con lo que se escribió.
- Lo anotado durante el turno viene cargado en «Lo que entró» y «Lo que salió», con su categoría;
  se puede corregir, sacar y agregar más. Lo que se anotó mientras se cargaba el cierre y no se
  llegó a ver entra solo. Un gasto que se agrega al cerrar también pide su categoría.
- **No muestra lo esperado.** Al guardar, lleva al detalle del cierre con el resultado: cierra, o
  cuánto falta o sobra en cada medio.
- El comentario es opcional y se escribe antes de guardar, sin ver el resultado. Después solo el
  admin lo cambia, al editar el cierre.
- Cada turno tiene un solo cierre. Con el cierre del turno ya cargado, la pantalla lo dice y lleva
  a verlo.

### Cierres, para Caja

- El bloque «Turno abierto» y, abajo, los cierres de todo el local, de quien los haya cargado, con
  su estado y su diferencia: los de los últimos 90 días, hasta 60, y lo dice cuando llega a ese
  tope (pedidos 126 y 231). La dirección sigue siendo `/admin/caja/mis-cierres`.

### Control de cierres, para el encargado y el admin

- Arriba, «Turno abierto» y los turnos pendientes. Después, la lista de todos los cierres con
  fecha, turno, quién lo cargó, estado, con cuánto inició la caja, con cuánto cerró y los retiros
  (pedido 85: un faltante en un medio y un sobrante en otro no se compensan). Los cierres anulados
  no figuran en la lista.
- Filtros por fechas (Hoy, Semana, Mes o personalizado), persona y estado. La lista está paginada.
- Los turnos pendientes aparecen marcados, cada uno con «Cargar cierre» (pedido 98). Un día con
  ventas no se marca como que no abrió (Santiago, 2026-11-21): el local abrió, y la base lo
  rechaza (`PC312`). Las marcas que ya existían se ven con «Deshacer» (pedido 85). Un día con
  cierre sin anular, con ventas o un día futuro no se marcan; si después se carga un cierre de un
  día marcado, la marca se desactiva sola.
- «Volver a cierres», desde Cargar cierre, vuelve a la lista con los filtros que tenía (pedido 126).
- Al abrir uno: el resultado, lo contado y lo esperado de cada medio, el fondo inicial, los
  ingresos, los retiros, los gastos de caja, lo que se anotó en el turno y se sacó al cerrar (por
  ejemplo, un retiro que se anotó de más), los tipos de venta controlados, las ventas del turno
  (también para Caja, desde el pedido 231; lo que se anotó y se sacó lo ven solo el encargado y el
  admin) y el comentario de quien lo cargó.
- Acciones: editar y anular, las dos del encargado y el admin. No se marca como revisado.
- «Ajustes de caja», un botón arriba: las horas de cierre, la diferencia aceptada y la diferencia grande, cada una explicada en la ventana.

### Avisos en Inicio (pedido 106)

En «Para atender», sección Caja, sobre los cierres sin anular de los últimos 7 días:

- **Con diferencia:** cuántos hay en los últimos 7 días, con día, quién cargó y qué medio no dio.
  Suma al número de Caja del menú. (Desde el pedido 126 no dice «sin revisar»: ese estado no existe.)
- **Diferencia grande:** los que tienen en algún medio una diferencia, de más o de menos, del monto
  «diferencia grande» o más. No suma otra vez al número de Caja del menú: ya cuentan en el aviso
  anterior.
- **Fondo distinto:** los que arrancaron con otro fondo del que quedó en el cierre anterior, lo que
  puede tapar un faltante. Suma al número de Caja del menú.
- **Ayer sin cierre:** un turno de ayer con ventas y sin cierre. Suma al número de Caja, uno por turno
  (Santiago, 2026-11-26, pedido 126).

El número de Caja del menú son los cierres con diferencia, más los de fondo distinto, más los turnos
de ayer sin cierre.

### Ideas de avisos (pedido 126)

Ofrecidas el 2026-11-26, sin elegir todavía:

1. Turnos sin cierre de la última semana, no solo los de ayer.
2. Algo anotado en el turno que se sacó al cerrar.
3. Una persona con faltante en 3 cierres o más en 30 días.
4. Un cierre que se postergó 3 veces o más.

### Diferencia grande (pedido 106)

- El admin define el monto en «Ajustes de caja». Arranca en $20.000 y tiene que ser mayor que la
  tolerancia. La diferencia se mira por medio de pago y no se compensa.

### Tolerancia

- El admin define un monto. Una diferencia menor figura como «cierra» y no genera aviso. La
  diferencia se ve igual.

### Horas de cierre y traba (pedido 98)

- El admin elige la hora de cierre de cada turno en «Ajustes de caja».
- A esa hora, si el turno vendió en la caja y no tiene cierre, Vender se traba con la ventana
  «Cierre de caja»: «Hacer el cierre» o «Postergar 10 min», sin límite de veces. Cada
  postergación queda registrada y se ve en el detalle del cierre.
- Lo vendido mientras se posterga queda en el turno que se está por cerrar: cada venta guarda
  su turno al cobrarse.
- También traba la caja de ayer sin cerrar (el último turno de ayer con ventas), y después del
  cierre de la noche no se vende hasta el día siguiente.
- La traba la decide la base: Caja la ve en todas sus pantallas salvo Cargar cierre; el encargado y
  el admin, solo en Vender. Con la caja del día ya cerrada se frena solo Vender, también para Caja
  (Santiago, 2026-12-21, pedido 240): la ventana lleva a ver los cierres.
- Cerrar la noche de hoy antes de su hora pregunta primero, porque desde ahí no se vende hasta el
  día siguiente (pedido 240).

## Reglas

1. El empleado cuenta a ciegas: no ve lo esperado hasta guardar.
2. Un cierre por turno: dos turnos por día, Mediodía y Noche (pedido 98). El segundo intento del
   mismo turno se rechaza.
3. El cierre queda a nombre de quien tiene la sesión iniciada. No se puede elegir a otro.
4. Un cierre guardado lo editan el encargado y el admin (pedidos 85 y 231; antes Caja editaba el
   suyo). Caja ve «¿Algo está mal? Avisale al encargado o a un administrador». Cada cambio queda en la auditoría con el valor
   anterior y el nuevo, también el de los retiros y los ingresos. El admin puede anularlo, con
   motivo; el anulado deja libre ese turno.
5. Caja no puede editar ni anular un cierre.
6. El cierre no espera a las ventas: se guarda igual y su resultado se calcula al mostrarlo.
7. Cada gasto pagado con la caja es un gasto en Gastos, con el monto, la descripción y la categoría
   que eligió el empleado. Un gasto de un cierre de antes de que se pidiera la categoría figura
   «Sin clasificar».
8. Anular un cierre anula los gastos que se agregaron al cerrarlo. Los que se anotaron en el
   momento siguen siendo gastos: vuelven a quedar anotados en el turno, como los retiros y los
   ingresos, que también vuelven a quedar anotados.
9. Si cambian las ventas de un día, el resultado cambia solo, porque se calcula al mostrar.
10. Se puede cargar el cierre de un día anterior que quedó sin cargar. No se puede cargar
    uno de un día futuro.
11. Un gasto de la caja no cambia su monto, su fecha ni su medio desde Gastos, ni se anula suelto:
    se corrige desde la caja o editando el cierre. La categoría y el proveedor sí se cambian.
12. Lo anotado en un turno que no vendió y no tuvo cierre pasa al turno siguiente: se ve ahí y, al
    guardar su cierre, queda en esa fecha y en ese turno (pedido 240). No pasa si en el medio hay un
    cierre que vale, ni si el turno vendió: ese espera el suyo.
13. Un cierre «Cierra» si ningún medio pasa la tolerancia y ningún tipo de venta controlado falla. Es
    un solo criterio en la ficha, las listas, Inicio y Reportes (pedido 240).
14. Al cambiar de turno o de fecha en Cargar cierre se conservan los medios, lo que queda y el
    comentario; el fondo, lo anotado y lo facturado por tipo son de cada turno (pedido 240).

## Casos de borde

- El empleado carga el cierre y después se sigue vendiendo: el resultado del cierre cambia
  solo, porque se calcula al mostrar, y puede quedar con diferencia.
- Caja puede editar una venta durante la hora siguiente aunque el turno ya tenga su cierre (Santiago,
  2026-11-21, y la hora desde el pedido 231); anularla, no. El resultado del cierre se recalcula y puede quedar con diferencia.
- Día sin ninguna venta: lo esperado es el fondo inicial, más lo que entró, menos retiros y gastos.
- Bajar el fondo inicial o declarar un retiro de más tapa un faltante: el control muestra lo
  retirado en cada cierre y marca «Fondo distinto»; el detalle dice cuánto (Santiago,
  2026-10-12).
- El fondo inicial de hoy no coincide con lo que se dejó ayer: el control lo marca como
  dato, sin tratarlo como diferencia.
- Un turno sin cierre: aparece marcado en el control y avisado en Inicio.
- Doble toque en «Guardar»: no crea dos cierres.
- El empleado se equivoca en un número: avisa al admin, que edita el cierre. Queda el valor
  anterior en la auditoría.
- Algo anotado en el turno se saca al cerrar: el admin lo ve en el detalle del cierre, en «Se anotó
  y se sacó».
- Se desactiva a un empleado con cierres cargados: sus cierres siguen a su nombre.

## Qué queda en la auditoría

- Cada cierre cargado, con todo lo declarado.
- Cada edición, con el valor anterior y el nuevo, y cada anulación, con quién, cuándo y el motivo.
- Lo anotado en el turno (retiros, ingresos y gastos), quién lo anotó, y si se anuló, el motivo.
- Cada cambio de la tolerancia y de las horas de cierre, con el valor anterior y el nuevo.

## Fuera de alcance

- Más de dos turnos por día, o un turno que cruza la medianoche.
- Que Caja edite un cierre guardado, o que explique la diferencia después de ver el resultado.
- Arqueos parciales durante el día.
- Conciliar con el resumen del banco o de la tarjeta.
- Vencimiento de la sesión o pedir la contraseña al guardar.
- Contar el efectivo por billete (Santiago, 2026-11-21: no hace falta).

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Lo esperado antes de declarar | No se muestra, ni lo vendido en el día en la pantalla de Vender (pedido 89) |
| Qué ventas suma lo esperado | Las cobradas en la caja del local, que son las del mostrador, cada una en el medio con que se cobró (pedido 89, Santiago 2026-11-21) |
| La diferencia después de guardar | Se muestra. El comentario se escribe antes de guardar (Santiago, 2026-11-21: queda así) |
| Cómo se carga | En una sola pantalla; la carga por pasos del pedido 100 quedó reemplazada (Santiago, 2026-11-21) |
| Corregir un cierre | Lo edita el admin (pedido 85); desde el 2026-10-28 se editaba, antes se anulaba y se cargaba de nuevo |
| Diferencias chicas | Tolerancia que define el admin |
| Fondo de cambio | Se declara en cada cierre, precargado con lo que quedó en el último cierre anterior; si ese no es el de ayer, un aviso dice de qué día viene |
| Turnos | Dos por día, Mediodía y Noche, cada uno con su cierre (Santiago, 2026-11-19, pedido 98; antes, uno por día) |
| Hora del cierre | Una por turno, fija y configurable por el admin; arranca en 16:00 y 23:00 hasta saber las de Manteca |
| A esa hora | Vender se traba hasta cargar el cierre, con «Postergar 10 min» sin límite y cada postergación registrada (Santiago, pedido 98) |
| Qué ventas son de cada turno | Cada venta guarda su turno al cobrarse: lo vendido mientras se posterga queda en el turno que se está por cerrar (pedido 98) |
| Turno sin ventas | No traba ni queda pendiente: el local no abrió ese turno (pedido 98) |
| Tipos de venta controlados | El admin marca cuáles; el cierre compara lo facturado de cada uno con lo cargado (Santiago, 2026-11-19, pedido 99) |
| Tolerancia de arranque | $500; el admin la cambia |
| Diferencia grande | Desde $20.000 por medio de pago, la cambia el admin; se avisa aparte en Inicio (Santiago, 2026-11-22, pedido 106) |
| Fecha del cierre | Se ve, con hoy por defecto; no acepta días futuros |
| Quién retiró | Texto libre |
| Retiros, ingresos y gastos durante el turno | Se anotan en el momento desde «Turno abierto» y vienen cargados en el cierre, donde se corrigen o se sacan; lo que se saca se ve en el detalle (Santiago, 2026-11-21, pedido 105) |
| Gasto que sale de un cierre o de «Turno abierto» | Es un gasto con la categoría que se eligió; en Gastos se cambia la categoría y el proveedor, y su monto se corrige desde la caja o editando el cierre |
| Sin ventas ese día | Lo esperado es $0 y el cierre queda «Con diferencia» (2026-10-28) |

## Sin decidir

| Qué | De qué depende |
|---|---|
| A qué hora cierra cada turno en Manteca | Del cliente. Arranca en 16:00 y 23:00, y el admin las cambia |
| Si el local cierra pasada la medianoche | Del cliente. El cierre de la noche quedaría en el día equivocado |

## Parte técnica

Construido el 2026-10-09 (pedido 28). El detalle está en
`docs/superpowers/specs/2026-10-09-cierres-de-caja-design.md`.

- **Base:** tablas `cierres_de_caja`, `retiros_de_caja` y `configuracion_de_caja`, y la
  columna `cierre_id` en `gastos`. Un índice único deja un solo cierre sin anular por día.
- **Guardar:** `cierres_guardar` crea el cierre a nombre de la sesión, con sus retiros, sus ingresos
  y sus gastos de caja (cada uno, un gasto en Gastos), todo junto o nada. Rechaza un día futuro
  (`PC301`) y un segundo cierre del día (`PC302`). Caja no escribe en Gastos.
- **Permisos:** Caja ve sus cierres, sus retiros y los gastos que declaró; el admin ve los
  de su local, los revisa y los anula. Nadie inserta directo ni borra.
- **Reglas:** un cierre anulado no se cambia (`PC303`); anular pide motivo (`PC304`) y anula
  los gastos que se agregaron al cerrar; un gasto de caja no cambia monto, fecha ni medio (`PC305`) ni se anula suelto
  (`PC306`).
- **Cálculo:** `resultadoDelCierre` (`src/lib/caja/resultado.ts`) da lo esperado, la
  diferencia y el estado por medio, con la tolerancia.
- **Pantallas:** `/admin/caja` (carga), `/admin/caja/mis-cierres`, `/admin/caja/control`
  (tolerancia, filtros, días sin cierre) y `/admin/caja/cierres/[id]`.

**Esperando ventas (pedido 84, 2026-11-08).** Se sumó y el pedido 89 lo sacó: las ventas se cargan en
el momento y `resultadoDeFila` compara siempre.

**Lo cobrado en la caja (pedido 89).** Migración `20261118120100_vender_en_el_mostrador`:
`cierres_con_resultado` suma solo las ventas con `en_la_caja`. Pruebas:
`tests/servicios/caja-con-el-mostrador.base.test.ts` y los puros de `src/lib/caja`.

**Cierres por turno (pedido 98).** Migraciones `20261119130000_cierres_por_turno` y
`20261119130100_traba_del_cierre`:
- `ventas.turno` y `cierres_de_caja.turno` (1 Mediodía, 2 Noche; lo anterior quedó en 2), y un
  cierre sin anular por `(local_id, fecha, turno)`;
- las horas en `configuracion_de_caja` (`hora_cierre_mediodia` y `hora_cierre_noche`, que cambia
  el admin) y la tabla `postergaciones_de_cierre`, que solo se escribe por `caja_postergar_cierre`;
- `caja_estado_del_turno(momento)` decide a qué turno va una venta y si el mostrador está trabado
  (`PV314` hora o ayer, `PV315` caja cerrada), sin montos; `ventas_guardar_mostrador` lo usa;
- `cierres_guardar` pide el turno (`PC302` por turno, `PC309` la noche antes que el mediodía) y
  `cierres_turnos_pendientes` da los pendientes del control, de Inicio y del reporte.

En la app: `src/lib/caja/turnos.ts` (textos y cuándo volver a preguntar),
`src/lib/caja/consultasDeTurnos.ts`, la ventana en `src/components/caja/` (en el layout del panel)
y `npm run sembrar:pruebas` deja las horas del local principal en 23:58 y 23:59 para que las
pruebas que venden hoy no se traben. Pruebas: `tests/reglas/cierres-por-turno.base.test.ts`,
`tests/reglas/traba-del-cierre.base.test.ts`, `tests/rls/postergaciones.base.test.ts`,
`tests/servicios/cierres-por-turno.base.test.ts`, los puros de `src/lib/caja` y
`e2e/caja-turnos.spec.ts` y `e2e/caja-turnos-control.spec.ts`.

**Tipos de venta controlados (pedido 99).** Migración `20261119140100_cierre_por_tipo`: la tabla
`controles_de_cierre` guarda lo facturado de cada tipo, y `cierres_controles` lo compara con lo
cargado en el turno. El estado del cierre suma los controles (`estadoConControles`).

**Acciones rápidas de la caja (pedido 105).** Migración `20261121130000_acciones_rapidas_de_caja`
(reversa en `supabase/reversas/`):
- `movimientos_de_caja` guarda los retiros e ingresos anotados en el turno e `ingresos_de_caja`, los
  del cierre. Los retiros y los ingresos de un cierre llevan `movimiento_id` si vinieron de lo
  anotado. Un gasto anotado en el momento es una fila de `gastos` con `anotado_en_el_turno` y su
  `turno` (`cierre_id` queda vacío hasta que se guarda el cierre); ningún rol escribe esas columnas.
  El admin lee los movimientos de su local; Caja, solo por función.
- Funciones: `caja_anotar_movimiento` (`PC313` si el turno ya cerró), `caja_anular_movimiento`
  (`PC318` si ya tiene cierre, `PC320` si ya estaba anulado), `caja_movimientos_del_turno` y
  `caja_categorias_de_gasto` (sin la categoría de sistema). Las que arman el cierre
  (`cierres_guardar_salidas` y sus auxiliares) son internas: nadie las ejecuta desde afuera.
- `cierres_guardar_caja` y `cierres_editar_caja` usan `cierres_guardar_salidas`: cada renglón que dice
  venir de lo anotado se valida contra el turno (`PC319`), lo anotado que se vio y se sacó se anula
  con motivo, lo que no se vio entra solo, y al editar los cambios de retiros e ingresos quedan en la
  auditoría. Una categoría elegida tiene que estar disponible (`PG201`); si no viene, el gasto del
  cierre queda «Sin clasificar», como antes de este pedido. La pantalla la pide siempre.
- `cierres_con_resultado` suma `ingresos_centavos`; `reglas_de_gastos` y `anular_gastos_del_cierre`
  tratan igual a un gasto de la caja antes y después de su cierre.
- En la app: `src/lib/caja/movimientos.ts` (formulario, renglones del cierre, lo que se sacó),
  `src/lib/caja/consultasDeTurnos.ts`, `src/lib/gastos/deCaja.ts` (qué es «de la caja»),
  `TurnoAbierto.tsx` y `SacadoDelCierre.tsx`. Pruebas: `tests/reglas/acciones-rapidas-de-caja.base.test.ts`,
  `tests/rls/movimientos-de-caja.base.test.ts` y los puros de `src/lib/caja` y `src/lib/gastos`.
  Spec: `docs/superpowers/specs/2026-11-21-acciones-rapidas-de-caja-design.md`.
