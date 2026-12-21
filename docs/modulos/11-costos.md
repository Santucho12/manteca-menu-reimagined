# Costos

Módulo 6 de `PROPUESTA.md`, con la composición del módulo 4 (la receta de cada producto).
Reemplaza el diseño del pedido 87. Santiago lo suma el 2026-11-19 (pedido 95), como
excepción a "lo de la segunda fase no se construye por adelantado"; lo que sigue lo definió
Claude con su OK ("lo que creas mejor"), partiendo de lo decidido el 2026-11-05 y 06.

Este archivo tiene dos partes. La definición funcional dice qué hace el módulo. La parte
técnica está en `docs/superpowers/specs/2026-11-19-costos-y-compras-design.md`.

## Para qué

Saber cuánto cuesta hacer cada producto, cuánto deja con el precio del menú y cuáles quedaron
debajo de lo que el dueño quiere ganar, para subir el precio a tiempo.

## Quién lo usa

Solo Admin. Caja no entra, y los costos nunca llegan al menú público.

## La receta de un producto

- **Receta del producto:** los insumos que lleva, con su cantidad en la unidad de uso, y
  **cuánto rinde** (una masa de 40 medialunas). Por defecto rinde 1.
- **Desperdicio:** un porcentaje que se suma al costo de los insumos, de 0 a 100 % (100 %
  duplica el costo; hasta el pedido 136 el tope era 50 %).
- **Receta por tamaño**: para lo que no es un múltiplo de la unidad. Un café Grande lleva más
  café y más leche que el Mediano, pero no el doble. Todas las formas usan la receta del
  producto salvo que una no se cuente en unidades ni en gramos, que la categoría mezcle unidad y
  peso, o que ya tenga su receta: ahí la página muestra una receta por tamaño, una debajo de la
  otra, cada una con su Guardar (Santiago, 2026-11-28, pedido 136; la mezcla, pedido 139).

Costo de una unidad = suma de (cantidad × lo que cuesta hoy el insumo), más el desperdicio,
dividido lo que rinde.

Si la categoría se vende solo por peso (Por cuarto, Por kilo), la receta rinde en **gramos**
(una tanda de 2.000 g) y lo que se calcula es el costo de un gramo (pedido 112).

## Presentaciones

Las presentaciones son las del Menú y son de la categoría. **Cuánto es cada una lo dice el
Menú**, en «Cómo se vende» de su categoría: unidades (Unidad 1, Media docena 6, Docena 12) o
gramos (Por cuarto 250). Costos lo toma de ahí, siempre, y no se puede cambiar en Costos
(Santiago, 2026-11-24, pedido 112; antes se cargaba también en Costos). Si la docena pasa a
traer 18, el costo la sigue al instante; las ventas ya hechas conservan el costo que guardaron.

Para Costos, cada presentación lleva solo:

- **Agregado:** un monto fijo que se suma (la caja de la docena). Por defecto, $0.

Costo de una presentación:

- con receta propia: el costo de esa receta, más el agregado;
- por unidades: costo de una unidad × las unidades del Menú, más el agregado;
- por peso: costo de un gramo × los gramos del Menú, más el agregado. Vale si la receta del
  producto rinde en gramos: si rinde en unidades, la forma por peso necesita su receta propia,
  para no dar un costo falso;
- la receta del producto **recuerda en qué rinde**: al guardarla, en gramos si el producto vende
  solo por peso y en unidades si vende alguna forma por unidad (las formas que no vende no
  cuentan). Si después se le suma una forma de la otra medida, esa forma pide su receta propia
  y la tanda de 1.000 g no pasa a leerse como 1.000 unidades (pedido 147). Una receta guardada
  cuando ninguna forma tenía medida sigue lo que el producto vende hoy;
- sin medida en el Menú (el café Mediano y Grande) y sin receta propia: no hay costo.

Se redondea al centavo una sola vez, al final.

## Márgenes

Dos porcentajes del local, que cambia el admin:

- **Margen objetivo** (por defecto 65 %): da el precio sugerido.
- **Margen mínimo** (por defecto 50 %): debajo de este, el producto se marca y avisa en Inicio.

## Cálculos

Para cada producto activo y cada presentación con precio en el menú:

- **Precio:** el del menú: el propio del producto o, si no tiene, el de la categoría.
- **Ganancia:** precio − costo, en pesos, y en porcentaje del precio.
- **Precio sugerido:** costo / (1 − margen objetivo), redondeado hacia arriba a $100.
- **Debajo del mínimo:** el porcentaje de ganancia es menor que el margen mínimo.

Sin números, con el motivo: "Falta la receta", "Falta la medida en el Menú o una receta
propia", "Sin precio en el
menú" o "Un insumo no tiene precio".

## El costo de lo vendido

Al vender en el mostrador, cada renglón guarda **el costo de ese momento**. Así la ganancia de
octubre sale con la harina de octubre y no con la de hoy. Un renglón vendido cuando el
producto no tenía costo queda sin costo, y los totales lo dicen ("12 ventas sin costo").

## Pantallas

### Costos (`/admin/costos`)

- Arriba, Ganancia promedio, Debajo del mínimo y Sin costo, siempre de todos los productos.
- Una fila por producto activo, separados por categoría como en el menú y por nombre, con una
  línea por cada forma que vende: costo, precio, ganancia en pesos y en porcentaje, y precio
  sugerido. Si son varias, lo dice debajo del nombre (pedidos 131 y 133). Las formas que el
  producto no vende no aparecen (pedido 132).
- Buscador (producto o categoría, con o sin tildes) y, al lado, Filtrar: todos, debajo del
  mínimo, sin receta. En el celular, cada etiqueta lleva el nombre de su forma.
- La fila abre la receta del producto. Arriba, el acceso a Márgenes y packaging.

### Receta de un producto (`/admin/costos/productos/[id]`)

- «Cuánto rinde», en su panel: rinde y desperdicio. Si la categoría se vende solo por peso,
  la ayuda del Rinde dice que son gramos.
- «Materia prima que lleva»: cada insumo con su cantidad, con la equivalencia de su unidad
  debajo (1 kg = 1.000 g). Cambiar un insumo ya elegido pide confirmar. Con tres o más, arriba
  aparece «Bajá para agregar un insumo», que lleva al botón (pedido 136).
- Al costado, «Lo que cuesta y deja»: cada forma con Cuesta, Se vende a y Sugerido.
- Con recetas por tamaño, una tarjeta por forma, cada una con su costo al costado.

### Márgenes y packaging (`/admin/costos/ajustes`)

El agregado de cada forma se muestra como «Packaging» (Santiago, 2026-11-28, pedido 135).

- Margen objetivo y margen mínimo.
- Por categoría, cada forma de venta con su medida del Menú, que solo se ve («12 unidades»,
  «250 g» o «Sin medida»), con el enlace «Cambiar en el Menú», y su agregado, que se carga
  acá. Cambiar un agregado afecta a todos los productos de esa categoría, y la pantalla lo
  dice.

### Reportes: Ganancia por producto

Para el período elegido: unidades vendidas, ventas, costo y ganancia de cada producto, en
pesos y en porcentaje, ordenado por la plata que dejó (el ranking por plata). Usa el costo
guardado en cada venta.

### Inicio

Aviso "N productos debajo del margen mínimo", que lleva a Costos con ese filtro. No aparece
si no hay ninguno.

## Reglas

- Nada se borra: sacar un insumo de una receta lo desactiva en ella.
- Cada cambio de receta, presentación y margen queda en la auditoría, con el valor anterior.
- Los costos no se leen sin sesión ni con otro rol que no sea Admin. Caja vende y su venta
  guarda el costo, pero no lo ve.
- El costo de la pantalla no se guarda: se calcula cada vez con lo que cuestan hoy los
  insumos. El de lo vendido sí se guarda, en la venta.
- Anular una venta no cambia su costo: deja de contar entero. Editarla tampoco: cada renglón que
  sigue con el mismo producto y la misma forma conserva el costo que guardó (pedido 147).

## Fuera de alcance

Stock, producción, preparaciones dentro de otras recetas y el centro de avisos.

## Parte técnica (pedido 95)

- Base: `supabase/migrations/20261119140000_recetas_y_costos.sql`. Tablas `recetas`,
  `renglones_de_receta`, `costos_de_presentacion` y `configuracion_de_costos`, solo para el
  admin activo de su local. Recetas y renglones se escriben solo con `recetas_guardar(datos)`
  (`PK300` sin permiso, `PK301` algo de otro local o de otra categoría, `PK302` un insumo
  desactivado nuevo, `PK303` repetidos, `PK304` sin insumos). Agregados (antes también las
  unidades, hasta el pedido 112) y márgenes se escriben directo, con RLS. La unidad de uso de un insumo que está en una receta no cambia (`PI303`).
- El costo se calcula en un solo lugar: `costos_de_productos_del_local(local)` (sin acceso
  directo) y `costos_de_productos()`, que lo da solo al admin activo de su local. Redondea al
  centavo una vez, la mitad hacia arriba. La venta (pedido 97) va a usar la primera.
- La ganancia, el porcentaje, el sugerido y "debajo del mínimo" son TypeScript puro, en
  `src/lib/costos/calculo.ts`. Lista, receta y ajustes en `src/lib/costos/`; pantallas en
  `src/app/admin/(panel)/costos/`. El aviso de Inicio sale de `cuantosDebajoDelMinimo`.
- El buscador de insumos se sacó el 2026-11-28 (pedido 136): cada insumo se elige de la lista
  de su renglón.

### El costo de lo vendido (pedido 97)

- `supabase/migrations/20261119170000_costo_de_lo_vendido.sql`: la columna
  `renglones_de_venta.costo_unitario_centavos` y el disparador `costo_al_vender`, que la
  completa al cargar el renglón con `costos_de_productos_del_local` (sin costo calculable,
  queda nula). Caja no lee la columna: no ve las ventas.
- `ganancia_por_producto(desde, hasta)`: unidades, ventas, costo, ganancia (sobre lo que tiene
  costo) y cuántos renglones no lo tienen. El reporte está en `/admin/reportes/ganancia`.

### La medida sale del Menú (pedido 112)

- `supabase/migrations/20261124130000_costos_con_la_medida_del_menu.sql` (reversa en
  `supabase/reversas/`): se borra `costos_de_presentacion.unidades`, que queda con el agregado
  (el admin escribe `presentacion_id` y `agregado_centavos`). `costos_de_productos_del_local`
  multiplica por `presentaciones.unidades` o, si la categoría no tiene formas por unidad, por
  `presentaciones.gramos`; sin medida y sin receta propia, el estado sigue siendo
  `sin_unidades`, que en pantalla dice «Falta la medida en el Menú o una receta propia». El
  costo que guarda cada venta sale de la misma función, así que también sigue al Menú.
- En la app: `src/lib/costos/medida.ts` (el texto de la medida, si la receta rinde en gramos y
  la ayuda del Rinde), `guardarAgregado` y `esquemaAgregado` en lugar de las unidades, y la
  lista de costos trae `unidades` y `gramos` de cada forma. Auditoría llama «Agregado» a la
  tabla.
- Pruebas: `tests/reglas/costos.base.test.ts` (la medida del Menú, la docena que pasa a 18, lo
  vendido por peso y la categoría mixta), `tests/rls/costos.base.test.ts` (el agregado solo lo
  escribe el admin), `tests/servicios/costos.base.test.ts`, los puros de `src/lib/costos` y de
  las dos pantallas, y `e2e/costos.spec.ts` puesto al día.

## Revisión del 2026-11-28 (pedido 139)

Con la skill `revisar-modulo`. Se corrigió: los tres números de arriba cambiaban con el
buscador y el filtro (ahora cuentan todo, `filtrarCostos` filtra solo la tabla); una categoría
que mezcla unidad y peso no tenía dónde cargar la receta de la forma por peso; en el celular las
etiquetas no decían de qué forma eran; el «Cómo funciona» no contaba las recetas por tamaño, la
receta nueva ni a dónde lleva cada aviso.

## Verificación del 2026-11-28 (pedido 147)

Con la skill `verificacion-funcional` (hallazgos 30 a 33 de `docs/verificacion-panel.md`).
Migración `20261128200000_costos_lo_de_la_verificacion` (reversa en `supabase/reversas/`):

- `recetas.rinde_en_gramos`: lo anota el disparador `anotar_rinde` cada vez que se guarda la
  receta del producto, con `recetas_rinde_en_gramos(producto)` (verdadero si vende solo por peso,
  falso si vende alguna forma por unidad, nulo si ninguna tiene medida; sin las formas
  apagadas). `costos_de_productos_del_local` usa la receta del producto en las formas por unidad
  solo si no rinde en gramos, y en las de peso solo si rinde en gramos; sin anotar, decide lo que
  el producto vende hoy. Las recetas que ya estaban se anotaron con lo que vendía cada producto.
- `formas_de_compra_reglas` frena el cambio de contenido de una forma con compras (`PI306`).
- `ventas_editar` deja anotados los costos de la venta (`ventas_costos_anteriores`) y
  `costo_al_vender` los usa para los renglones con el mismo producto y la misma forma.
- Pruebas: `tests/reglas/rinde-de-la-receta.base.test.ts`,
  `tests/reglas/contenido-con-compras.base.test.ts` y
  `tests/reglas/editar-conserva-el-costo.base.test.ts`.

## Ideas de avisos (pedido 126)

Ofrecidas el 2026-11-26 en la revisión del módulo, sin elegir todavía:

1. El costo de un producto subió 10 % o más en 30 días.
2. Un producto entre los 5 más vendidos sin receta (hoy se mezcla con los demás sin receta).
3. La ganancia promedio bajó 5 puntos o más contra el mes anterior.
4. Un insumo de una receta con precio de más de 60 días.

Ofrecidas el 2026-11-28 (pedido 139), sin elegir todavía:

5. Un tamaño grande que cuesta menos que uno más chico del mismo producto (el Grande de un café
   por debajo del Mediano): probable error en su receta.
6. Un producto que se vende (salió en ventas del mes) y no tiene ninguna forma con costo.
7. El packaging de una forma pesa más del 20 % de su costo.
8. Una receta con desperdicio de 30 % o más: revisar si está bien cargado.

Ofrecidas el 2026-11-28, a pedido de Santiago, sin elegir todavía:

9. Vendido a pérdida en el mes: lo que se cobró por debajo del costo guardado en cada venta.
10. Lo que dejaron de ganar este mes las ventas debajo del mínimo, contra el precio sugerido.
11. Lo vendido en el mes dejó menos que el margen mínimo (con el costo guardado en cada venta).
12. Una cantidad sospechosa en una receta: 100 veces o más la de ese insumo en las otras recetas
    (kilos cargados como gramos).
13. Una receta que rinde 1 en una categoría por unidad y lleva 1 kg o más de insumos.
14. Un cambio de receta que movió el costo 30 % o más: revisar la carga.
15. Productos cuyo costo sale de precios de referencia y no de compras reales.

Elegidas el 2026-11-28 (pedido 141): la 12, la 13 y la 14 de arriba (las tres de errores de carga), ya construidas:

- **Cantidad sospechosa:** un renglón con 100 veces más o menos que la mediana de ese insumo en
  las otras recetas del local, si lo llevan al menos 2. En el local de ejemplo lo normal llega a 7
  veces.
- **Rinde 1 sospechoso:** la receta del producto (no las de tamaño) rinde 1, la categoría no se vende
  solo por peso y lleva 1 kg o más entre gramos y ml. Si Manteca vende algo entero por unidad (una
  torta) avisaría en falso. Santiago (2026-11-28): por ahora no importa; queda 1 kg.
- **Cambio fuerte:** al guardar, `recetas_guardar` anota en la receta cuánto movió el costo el
  cambio (`cambio_de_costo_porcentaje`), con los mismos precios de insumos antes y después. Avisa
  30 % o más, para arriba o para abajo, durante 7 días; guardarla igual lo vuelve a 0. Una receta
  nueva o sin costo antes no tiene cambio. Migración `20261128170000_cambio_de_costo_de_receta`.
- Los tres llevan a la receta (o a Costos si son varios) y suman en Costos en la barra.

## Revisión general (pedido 242, 2026-12-21)

- Las cantidades aceptan decimales con coma, y algo mal escrito se marca en su renglón.
- Una preparación se puede desactivar y reactivar; dice en qué se mide y cuánto cuesta por esa medida.
- Una preparación con un insumo desactivado muestra su nombre.
- La receta propia de un tamaño arranca con su parte de la del producto (de 40 medialunas, la docena
  lleva 12 de 40), no con la tanda entera.
- El aviso de los productos debajo del recargo mínimo dice cuáles son (pedido 243).
