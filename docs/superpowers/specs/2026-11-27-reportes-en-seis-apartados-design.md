# Reportes en seis apartados (pedido 129)

Decidido con Santiago el 2026-11-27. Parte del estado del pedido 127: los reportes no comparan
con otro período; se elige de qué fecha a qué fecha (Hoy, Semana, Mes, 3 meses, Año o
Personalizado).

## Global Constraints

- TDD: primero el test, verlo fallar, después el código. Sin mocks: lo puro se llama directo; lo
  que lee la base, contra `mantecatest` (la base de pruebas de esta computadora), sembrando y
  borrando lo propio en un período propio de 2017, que nadie más usa.
- Cada cálculo se prueba contra un caso armado a mano con el resultado escrito en el test, y con
  sus invariantes: lo repartido suma el total del que sale (por medio, por hora, por persona, por
  proveedor, fijos más variables).
- Funciones de `.ts` hasta 20 líneas, componentes hasta 80, archivos hasta 300, sin contar blancos
  ni comentarios. La lógica no vive en los `.tsx`.
- Español rioplatense con voseo en pantalla. Plata en centavos enteros (`bigint` en la base,
  `number` entero en TypeScript). El día es el de Argentina; hoy entra como parámetro.
- Las funciones nuevas de la base son `security invoker`, arrancan con
  `reportes_exigir_admin()` (rechazo `42501` para invitado, caja, encargado, desactivado y
  visitante) y filtran por `local_del_usuario()`. Cada una trae su test de quién la lee.
- Lo anulado no cuenta, salvo en «Lo que se dejó de cobrar», que lo lista a propósito.
- La migración se aplica solo a `mantecatest`, con su reversa probada. Pasarla a pruebas y a la
  real, publicar y toda excepción las decide Santiago. Sin push.
- Mientras se construye, cada tarea corre sus tests nuevos y `npm run tipos`. Al cerrar: lint,
  todos los puros, los de base de Reportes, build y el e2e de Reportes en los dos tamaños
  (Santiago, 2026-11-27).

## Los seis apartados

`/admin/reportes` muestra seis tarjetas. Cada apartado es una pantalla con el período arriba,
una vez, y sus bloques debajo.

| Apartado | Ruta | Bloques |
|---|---|---|
| Ventas | `/admin/reportes/ventas` | Cifras; día a día o mes a mes; por día de la semana; por hora; por turno |
| Cobros | `/admin/reportes/cobros` | Por medio de pago; por tipo de venta |
| Productos | `/admin/reportes/productos` | Cifras; tabla por producto o por categoría con ventas y ganancia; lo que no se vendió |
| Gastos | `/admin/reportes/gastos` | Cifras; día a día o mes a mes; por categoría; por proveedor |
| Caja y equipo | `/admin/reportes/caja` | Cifras de caja; dónde no cierra; cierres por día; por turno; por persona; lo que se dejó de cobrar |
| Balance | `/admin/reportes/resultado` | Balance, ventas y gastos; mes a mes; fijos y variables, con lo que hay que vender |

Las rutas que se van llevan a su apartado, con el mismo período: `ganancia` y `categorias` a
Productos (`categorias` con `vista=categorias`), `tipos` a Cobros y `gastos-por-periodo` a
Gastos. El enlace de Inicio sigue andando.

La tabla principal de cada apartado se pagina como hoy (`pagina`). Las tablas de los otros
bloques muestran las 10 primeras y, si hay más, un enlace «Ver todos (N)» que abre ese bloque
entero (`abrir=<bloque>` en la dirección, sin perder el período).

## Cálculos

### Ventas

- **Cifras:** ventas, cantidad y ticket promedio, como hoy (`reporte_ventas_por_dia`).
- **Por día de la semana** (lunes a domingo): de cada día, lo vendido en total, en cuántos de esos
  días hubo ventas y el **promedio por día que vendió** = total / esos días, redondeado al centavo.
  Va el promedio porque un mes puede tener cinco sábados y cuatro martes: el total solo engaña. Se
  divide por los días con ventas y no por todos los del período: los que el local no abrió, o los
  de antes de que se cargara nada, lo hundían (en la revisión del 2026-11-28, el local Manteca con
  Año tenía ventas en 5 días y el promedio salía casi 50 veces más chico). Caso: con $100 el lunes
  1 y $300 el lunes 8 → lunes: total $400, 2 lunes con ventas, promedio $200; martes sin ventas:
  sin promedio.
- **Por hora** (de 0 a 23, en Argentina, por `cerrada_en`): ventas y monto de cada hora con
  algo. Una venta cargada con otra fecha que la de su cobro (una venta a mano de un día
  anterior) no tiene hora: no entra acá y se dice cuántas son. Entra igual en día de la semana y
  en turno.
- **Por turno** (Mediodía y Noche, el turno que guardó la venta): ventas, monto, ticket y parte
  del total.
- Invariante: día de la semana y turno suman el total del período; por hora suma el total menos
  lo que no tiene hora.

### Cobros

- **Por medio de pago:** efectivo, débito, crédito, QR, transferencia y fuera de la caja, de los
  pagos de las ventas cerradas sin anular: monto, cuántas ventas lo usaron y parte del total.
  Una venta pagada con dos medios suma a cada uno lo suyo y cuenta como venta en los dos, así
  que las ventas por medio pueden sumar más que las ventas: se dice. Si una venta tiene pagos que
  no llegan a su total (alguna vieja de Fudo), la diferencia va en «Sin medio», para que lo
  repartido sume siempre el total de Ventas.
- **Por tipo de venta:** como hoy (`reporte_ventas_por_tipo`), con su parte del total.

### Productos

- Una sola tabla, con un selector **Por producto / Por categoría** (`vista`):
  - por producto: el producto con lo vendido de cada forma debajo, ventas, costo, ganancia y
    cuánto deja. Junta `reporte_ventas_por_producto` y `ganancia_por_producto` por producto (lo
    no vinculado, en «Sin vincular», al final).
  - por categoría: ventas que la incluyen, ventas, costo y ganancia, sumando sus productos.
- Ventas es lo cobrado (con el descuento repartido, pedido 109). Costo y ganancia, solo de lo que
  tiene costo; «Deja» = ganancia / (ganancia + costo). Sin costo dice «Sin costo», y arriba se
  avisa cuántos renglones no lo tienen, como hoy.
- Invariantes: las ventas de la tabla suman las de Ventas; la ganancia por categoría suma la de
  sus productos.
- **Lo que no se vendió:** productos activos y visibles de una categoría activa y visible, con al
  menos un precio activo, sin ningún renglón en una venta cerrada sin anular del período. Las
  facturas surtidas no tienen producto: se avisa debajo que un producto vendido solo en surtidas
  aparece acá.

### Gastos

- **Cifras:** total y cantidad de gastos.
- **Día a día o mes a mes** y **por categoría**, como hoy (`reporte_gastos`).
- **Por proveedor:** monto, cantidad de gastos y parte del total; sin proveedor, «Sin
  proveedor», al final. Invariante: suma el total.

### Caja y equipo

Todo sale de `cierres_con_resultado` (sin anular) y del resultado de cada cierre
(`resultadoDeFila`), el mismo que usa Control de cierres.

- **Arreglo:** un cierre **cierra** o tiene **diferencia** según su resultado: cada medio contra
  la tolerancia, sin compensar uno con otro (pedido 85). Su **faltante** es la suma de lo que
  falta en cada medio y su **sobrante**, la de lo que sobra. Caso: falta $5.000 de efectivo y
  sobra $5.000 de crédito, con tolerancia $500 → con diferencia, faltante $5.000, sobrante
  $5.000 (antes decía «cierra» en verde). Caso: falta $300 de efectivo → cierra, faltante $300.
- **Cifras:** cierres, cierres con diferencia, lo que faltó, lo que sobró, y los retiros,
  ingresos y gastos pagados con la caja, sumados.
- **Dónde no cierra:** cada medio fuera de la tolerancia de cada cierre, una barra por «día
  turno · medio», las 31 más grandes, en orden de fecha.
- **Cierres por día:** como hoy, con la diferencia de cada medio que no cierra («Efectivo: faltan
  $5.000 · Crédito: sobran $5.000»), «Cierra» si cierra, y los turnos sin cierre y los días que
  no abrió.
- **Por turno:** Mediodía y Noche: cierres, con diferencia, faltó y sobró.
- **Por persona:** una fila por quien cobró o cargó cierres: ventas que cobró (`creado_por`),
  monto, ticket, descuentos que hizo, ventas suyas anuladas, ventas que editó (`editada_por`),
  cierres, faltó y sobró (sumado por medio, como arriba). Invariante: ventas y monto suman lo
  cobrado por personas; lo que no tiene quién (viejo de Fudo) va en «Sin persona».
- **Lo que se dejó de cobrar** (de las ventas del período, con quién y el motivo):
  - descuentos: ventas cerradas sin anular con descuento: el monto descontado y su motivo, y los
    descuentos agrupados por motivo (mismo texto sin importar mayúsculas ni espacios);
  - precios bajados a mano: renglones con el precio cambiado por debajo del que tiene hoy el
    menú para ese producto en esa forma, lo que se dejó de cobrar = cantidad × (menú − cobrado),
    redondeado. Más caro (Pedidos Ya) no cuenta; lo que ya no está en el menú no se compara.
    Igual que el aviso de Inicio;
  - anuladas: monto, quién la anuló y el motivo;
  - editadas después de cobrarlas: quién y el motivo.
  - Caso: venta de $10.000 con 10 % de descuento («cliente frecuente») → descuento $1.000; 2
    medialunas a $800 con el menú en $1.000 → bajado $400.

### Balance

- **Balance, ventas y gastos** y **mes a mes**, como hoy. Se saca la tabla de gastos por
  categoría (está en Gastos) y va un enlace «Ver en qué se gastó».
- **Fijos y variables:** fijo es el gasto que dejó un gasto fijo (con `recurrente_id` propio o el
  de lo por pagar que pagó); el resto es variable. Lo que hay que vender para cubrir los fijos =
  fijos / (1 − variables / ventas), redondeado. Si los variables llegan o pasan a las ventas, no
  hay número: «Con estos gastos variables, vender más no alcanza a cubrir los fijos». Sin ventas
  o sin fijos, no se calcula. Caso: ventas $1.000.000, variables $400.000, fijos $300.000 → hay
  que vender $500.000. Se aclara que cuenta los fijos pagados en el período.
- Invariante: fijos + variables = gastos.

## Base

Migración `20261127120000_reportes_en_seis_apartados`, solo funciones nuevas (no cambia tablas ni
las funciones que ya usa Inicio):

| Función | Devuelve |
|---|---|
| `reporte_ventas_por_momento(desde, hasta)` | `dia_semana` (1 lunes a 7 domingo), `hora` (0 a 23, nula sin hora), `turno`, `ventas`, `monto_centavos` |
| `reporte_ventas_por_medio(desde, hasta)` | `medio` (o `sin_medio`), `ventas`, `monto_centavos` |
| `reporte_ventas_por_persona(desde, hasta)` | `persona_id`, `persona`, `ventas`, `monto_centavos`, `descuento_centavos`, `anuladas`, `anulado_centavos`, `editadas` |
| `reporte_lo_que_no_se_cobro(desde, hasta)` | Una fila por venta con descuento, precio bajado, anulada o editada: fecha, hora, quién la cobró, total, descuento y motivo, bajado y motivo, anulada, quién y motivo, editada, quién y motivo |
| `reporte_gastos_por_proveedor(desde, hasta)` | `proveedor_id`, `proveedor`, `gastos`, `monto_centavos` |
| `reporte_gastos_fijos(desde, hasta)` | `fijos_centavos`, `variables_centavos` |
| `reporte_productos_sin_ventas(desde, hasta)` | `producto_id`, `producto`, `categoria` |

## Pruebas

- Puros (`src/lib/reportes/*.test.ts`): cada agrupación y cálculo con los casos de arriba y sus
  invariantes.
- Base (`tests/reglas/reportes-apartados.base.test.ts` y siguientes): cada función contra lo
  sembrado en 2017, con el resultado escrito a mano, lo anulado afuera, otro local vacío y, en
  `tests/rls/reportes.base.test.ts`, el rechazo para cada rol sin permiso.
- En vivo (`e2e/reportes.spec.ts` rehecho): la lista lleva a los seis; cada apartado muestra lo
  sembrado; Productos cambia a categorías; una ruta vieja lleva a su apartado. Capturas en
  computadora y celular.

## Fuera de alcance

Comparar con otro período (pedido 127); insumos contra precios del menú (hay poca historia de
compras); exportar; stock, mermas y producción.
