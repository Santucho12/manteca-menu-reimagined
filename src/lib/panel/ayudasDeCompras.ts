import type { Ayuda, ClaveDeAyuda } from './ayudasDeLaBase';

/** Las ayudas de lo que se compra y lo que cuesta: Compras (pedido 199), Costos y Materia prima. */
export const AYUDAS_DE_COMPRAS: Partial<Record<ClaveDeAyuda, Ayuda>> = {
  compras: {
    titulo: 'Cómo funciona Compras',
    introduccion:
      'Acá cargás lo que le pedís a cada proveedor y cómo lo pagás. Cada compra queda en Gastos: pagada, en Pagados; con fecha de pago, en Próximos pagos, y la pagás desde ahí.',
    temas: [
      {
        titulo: 'Nueva compra',
        puntos: [
          'Elegí el proveedor: aparecen solo las materias primas que le comprás. Poné cuánto pedís y a qué precio; el precio arranca con el último que pagaste. Si algo vino bonificado, poné 0: un precio vacío se avisa.',
          'Con Agregar otro proveedor sumás otro a la misma carga: queda una compra por proveedor, cada una con su pago. Si una no se puede guardar, no se guarda ninguna.',
          'Ya lo pagué pide cómo y qué día: va a Pagados. Lo pago el… pide la fecha: va a Próximos pagos y lo pagás desde Gastos.',
          'Al guardar, cada insumo toma el precio de la compra.',
          'Si con el proveedor que elegís tenés saldo a favor por notas de crédito, te lo avisa. Si ya la pagaste, en El pago ponés cuánto de ese saldo usaste.',
        ],
      },
      {
        titulo: 'La lista y la ficha',
        puntos: [
          'La lista muestra las compras del mes, con flechas para cambiar de mes y el filtro por proveedor. Cada una dice si está pagada, cuándo vence o, si todavía falta pagar algo, Pagada en parte: arriba, lo que falta suma en Por pagar, o en Vencido si ya venció.',
          'En la ficha le mandás el pedido por WhatsApp o lo copiás, la editás o la anulás. Anularla anula también su gasto o lo por pagar, y su nota de crédito.',
          'Pagada, la ficha dice cuánto pagaste, cuánto fue con saldo a favor y, si la pagaste en partes, cuánto falta.',
          'Volver a pedir, en la ficha, abre una compra nueva con el mismo proveedor y lo mismo que le pediste, al precio de hoy.',
        ],
      },
      {
        titulo: 'Si llegó distinto',
        puntos: [
          'Editá la compra. Por pagar, si vino más, lo que debés sube a lo que vino; si vino menos, seguís debiendo la factura y la diferencia queda como nota de crédito a tu favor. Ya pagada y vino menos, elegís «Me dieron una nota de crédito» o, si lo pagado estaba mal cargado, «Lo cargué mal: pagué solo lo que vino»; si vino más, lo pagás después o ya se lo pagaste. Pagada en parte, lo que falta sigue solo al total nuevo.',
          'La nota de crédito de una compra no paga esa misma compra: queda a favor para las otras de ese proveedor. Si ya la usaste en otro pago, para cambiarla o anular la compra primero anulá ese pago.',
          'La factura llega con la mercadería: anotala al editar la compra.',
          'Si vino menos de lo pedido, Inicio avisa que llegó incompleto. El saldo a favor por notas de crédito queda como aviso en Inicio hasta que se usa.',
        ],
      },
      {
        titulo: 'Desde otras pantallas',
        puntos: [
          'En la ficha de un proveedor, Nueva compra arranca con él elegido. Para ver las suyas, filtrá esta lista por proveedor.',
          'En la ficha de un insumo, Pedir, junto a cada proveedor que lo vende, arranca la compra con ese proveedor y ese artículo.',
          'Gastos ya no carga mercadería: se carga acá. La caja sigue anotando la mercadería que paga en efectivo durante el turno.',
        ],
      },
    ],
  },
  costos: {
    titulo: 'Cómo funciona Costos',
    introduccion:
      'Acá ves cuánto te cuesta hacer cada producto, cuánto te deja con el precio del menú y cuáles quedaron debajo de lo que querés ganar. El costo sale de la receta de cada producto y de lo que cuesta cada insumo en Materia prima. El encargado ve lo que cuesta y a cuánto se vende: los recargos y el precio sugerido son del admin.',
    temas: [
      {
        titulo: 'La lista',
        puntos: [
          'Arriba, tres números: Recargo promedio (cuánto le ganás al costo), cuántos productos están Debajo del mínimo y cuántos quedaron Sin costo. Siempre cuentan todos los productos, aunque busques o filtres.',
          'Los productos van separados por categoría, como en el menú, y cada uno es una fila con una línea por forma de venta (si son varias, lo dice debajo del nombre). Cada línea muestra el costo, el precio del menú, la ganancia en pesos, el recargo y el Precio sugerido. Las formas que un producto no vende no aparecen.',
          'Recargo es lo que le ganás al costo: con $300 de costo y $900 de precio, ganás $600, un recargo de 200 %. Va en verde si llega al recargo mínimo, en rojo si queda debajo y en naranja si falta algo para calcularlo.',
          'Si no hay número, dice por qué: Falta la receta, Falta la medida en el Menú o una receta propia, Un insumo no tiene precio o Sin precio en el menú.',
          'El buscador encuentra un producto o una categoría mientras escribís, con o sin tildes. Al lado, el desplegable (Todos los productos) filtra: Debajo del mínimo muestra los que tienen menos que el recargo mínimo; Sin costo, los que tienen alguna forma sin costo (falta la receta, la medida o un precio), los mismos que cuenta el número de arriba.',
          'Tocá un producto para ver y cargar su receta. En el celular, cada producto es una tarjeta y cada etiqueta dice de qué forma es.',
        ],
      },
      {
        titulo: 'La receta',
        puntos: [
          'Arriba, Cuánto rinde: cuántas unidades salen de esta receta (una masa que da 40 medialunas rinde 40) y el desperdicio, de 0 a 100 %, que se suma al costo (100 % lo duplica). Si la categoría se vende por peso, la receta rinde en gramos: el cuarto cuesta 250 gramos de la receta. Al guardarla, la receta recuerda si rinde en gramos o en unidades: si después el producto suma una forma de la otra medida, esa forma pide su receta propia.',
          'Abajo, la Materia prima que lleva: con Agregar insumo sumás un renglón, elegís el insumo y escribís la cantidad en su unidad (en gramos: 1 kg = 1.000 g). Con el tachito lo quitás. Si cambiás un insumo ya elegido, te pregunta antes. Con una lista larga, Bajá para agregar un insumo te lleva al botón. La receta lleva al menos un insumo.',
          'Si un insumo dice Desactivado en Materia prima, la receta lo sigue usando con su último precio: cambialo por otro si ya no lo comprás.',
          'Lo que cuesta cada insumo sale de Materia prima: el precio de la última compra o, si todavía no se compró, el de referencia.',
          'Al costado, Lo que cuesta y deja: cada forma con Cuesta, Se vende a y Sugerido, y su recargo. Tocá Guardar receta para que cambie; Cancelar vuelve a la lista sin guardar.',
          'Todas las formas de venta usan la misma receta: la del producto, multiplicada por lo que trae cada forma según el Menú (la docena, 12 veces). Si una forma no se cuenta en unidades ni en gramos (los tamaños del café), o la categoría mezcla unidad y peso, la página muestra una receta por tamaño, una debajo de la otra, cada una con su Guardar.',
        ],
      },
      {
        titulo: 'Recargos y packaging',
        puntos: [
          'Recargo objetivo: lo que querés ganar sobre el costo. Da el Precio sugerido: el costo por (1 + el recargo), redondeado hacia arriba a $100; con 200 %, un costo de $300 da $900. Recargo mínimo: debajo de este el producto se marca en rojo y avisa en Inicio. Los dos van de 1 a 1000 % (el mínimo puede ser 0) y el mínimo no puede ser más que el objetivo. Se guardan con Guardar recargos.',
          'Cada categoría muestra sus formas de venta con cuánto trae cada una (la docena, 12 unidades; el cuarto, 250 g; Sin medida si el Menú no lo dice). Eso sale del Menú, de Cómo se vende en su categoría: el lápiz te lleva ahí. Si la cambiás, el costo la sigue al momento.',
          'Packaging: en cada forma, Gasto en packaging es lo que se suma al costo cuando vendés en esa forma, aparte de la receta, como la caja de la docena o la bolsa del cuarto. Vale para todos los productos de la categoría; si no usás packaging, dejalo vacío. Cada categoría tiene un solo Guardar para todas sus formas.',
        ],
      },
      {
        titulo: 'Lo vendido',
        puntos: [
          'Cada venta guarda el costo de ese momento. Cambiar una receta, un packaging o el precio de un insumo cambia el costo de acá en adelante y no cambia las ventas ya hechas. Por eso la ganancia de un mes, en Reportes, sale con los costos de ese mes.',
          'Lo que se vendió cuando el producto no tenía costo queda sin costo, y Reportes lo cuenta aparte.',
          'Editar una venta conserva el costo que guardó cada producto que sigue en la misma forma: solo lo que se suma o cambia de forma toma el costo de hoy.',
        ],
      },
      {
        titulo: 'Lo que Inicio avisa',
        puntos: [
          'Inicio avisa los productos debajo del recargo mínimo, los productos sin receta y, entre los 5 más vendidos del mes, los que tienen menos que el recargo objetivo. Los tres suman en Costos, en el menú de la izquierda. El de debajo del mínimo lleva a la lista filtrada y el de sin receta, al filtro Sin costo; el de los más vendidos, a la lista o, si es uno solo, a ese producto.',
          'También avisa lo que parece mal cargado en una receta: un insumo con 100 veces más o menos de lo habitual en tus otras recetas (un kilo cargado como gramo), una receta del producto que rinde 1 y lleva 1 kg o más de insumos (sin contar las recetas por tamaño ni las categorías por peso), y un cambio de receta que movió el costo 30 % o más, durante 7 días. Si el cambio está bien, guardala de nuevo sin cambios y deja de avisar. Los tres llevan a la receta y suman en Costos.',
        ],
      },
    ],
  },
  'materia-prima': {
    titulo: 'Cómo funciona Materia prima',
    introduccion:
      'Acá tenés los insumos que usás, cómo se compra cada uno y lo que cuesta hoy. Con eso Costos calcula cuánto te cuesta cada producto.',
    temas: [
      {
        titulo: 'La lista',
        puntos: [
          'Muestra cada insumo, En qué se mide, el Costo hoy, De dónde sale y En recetas: en cuántas recetas está. Va de a 25 por página.',
          'Lo que se mide en gramos se muestra por kilo, y lo que se mide en mililitros, por litro: se lee mejor que por gramo.',
          'De dónde sale dice Compra del 12/11, en verde, si viene de la última compra; Precio de referencia, en gris, si todavía no se compró; o Sin precio, en rojo: ese insumo no tiene costo y Costos lo avisa en los productos que lo usan.',
          'Buscar por nombre filtra la lista mientras escribís. En Todos los proveedores elegí uno para ver solo lo que le comprás.',
          'Ver desactivados muestra los que ya no usás, y Ver activos vuelve.',
          'El aviso de Inicio de insumos sin precio abre la lista en Sin precio en recetas: solo los que usás en una receta y no tienen precio. Con Quitar volvés a verlos todos.',
        ],
      },
      {
        titulo: 'Lo que cuesta hoy',
        puntos: [
          'Es el precio de la última compra cargada en Compras, de cualquier proveedor y forma de compra: si la bolsa de 25 kg salió $32.000, el kilo cuesta $1.280.',
          'Si todavía no se compró, vale el Precio de referencia que cambiaste por última vez, de cualquier proveedor.',
          'Si anulás esa compra, vuelve solo el precio anterior.',
          'No se guarda: se calcula cada vez, así que Costos lo toma al momento.',
        ],
      },
      {
        titulo: 'Cargar un insumo',
        puntos: [
          'Va en dos pasos. Primero el insumo: el nombre, En qué se mide en las recetas (gramos, mililitros o unidades) y, si querés, Observaciones. Tocá Cargar y seguir.',
          'Si ya hay uno con el mismo nombre, el sistema te avisa y te deja seguir.',
          'Después, cómo se compra: podés cargar varias formas de compra de una vez. Saltar por ahora te lleva a su ficha, pero sin forma de compra no tiene precio.',
        ],
      },
      {
        titulo: 'Cómo se compra',
        puntos: [
          'Cada forma de compra es cómo llega: la bolsa de 25 kg, el maple de 30. Cuánto trae va en la unidad del insumo (25.000 gramos), y abajo te dice Son 25 kg. Si la forma ya tiene compras, Cuánto trae no se cambia, porque cambiaría lo que costó lo ya comprado: para otro tamaño, agregá una forma nueva.',
          'Si cargás una casi igual a otra que ya tiene, el sistema te avisa.',
          'Quién la vende y a cuánto no se carga acá: se suma en la ficha de cada proveedor, en Qué le comprás. Una forma sin nadie dice Ningún proveedor: sumalo desde Proveedores.',
          'En la ficha, cada forma muestra a cada proveedor con su precio: De la compra del 12/11, en verde, o Precio de referencia, en gris.',
          'Se suman con Agregar, en su bloque, o desde Editar del insumo. Tocá una para cambiarla. En Editar, el tacho la quita sin borrarla: lo que ya se compró queda como estaba, y Volver a usar la trae de nuevo.',
        ],
      },
      {
        titulo: 'La ficha',
        puntos: [
          'Arriba, el Costo hoy, cuántas formas de compra activas tiene y en cuántas recetas está.',
          'En Datos están en qué se mide, si está activo, las observaciones y Cargado por: quién lo dio de alta y cuándo.',
          'Últimas compras: de quién, cuántas y a cuánto cada una. Tocá una para ver su compra.',
          'Recetas que lo usan: cada producto que lo lleva en su receta.',
          'Cada lista muestra hasta 3; con más, Ver todas las abre y Ver menos las cierra.',
        ],
      },
      {
        titulo: 'Desactivados',
        puntos: [
          'Un insumo no se borra: se desactiva desde su ficha. Desactivado, no se elige en una receta nueva ni al cargar una compra; las recetas que ya lo tenían lo siguen usando y lo muestran marcado.',
          'En qué se mide no se cambia si el insumo ya está en una receta o en una compra: cambiaría todas sus cantidades.',
          'Una forma de compra quitada deja de dar su Precio de referencia, pero si la última compra fue de esa forma, sigue marcando el costo.',
          'Con Ver desactivados los ves, y desde su ficha los podés reactivar.',
        ],
      },
    ],
  },
};
