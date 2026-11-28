import type { Ayuda, ClaveDeAyuda } from './ayudasDeLaBase';

/** Las ayudas de lo que cuesta: Costos y Materia prima. Las compras se cuentan en Gastos (pedido 118). */
export const AYUDAS_DE_COMPRAS: Partial<Record<ClaveDeAyuda, Ayuda>> = {
  costos: {
    titulo: 'Cómo funciona Costos',
    introduccion:
      'Acá ves cuánto te cuesta hacer cada producto, cuánto te deja con el precio del menú y cuáles quedaron debajo de lo que querés ganar.',
    temas: [
      {
        titulo: 'La lista',
        puntos: [
          'Arriba, tres números: Ganancia promedio (de lo que cobrás, lo que te queda después del costo), cuántos productos están Debajo del mínimo y cuántos quedaron Sin costo.',
          'Cada producto muestra, por presentación, el costo, el precio del menú, la ganancia en pesos y en porcentaje y el Precio sugerido.',
          'Por defecto va del que menos deja al que más. También se puede ordenar por nombre.',
          'Debajo del mínimo muestra los que dejan menos que el Margen mínimo; Sin receta, los que todavía no la tienen.',
          'Si no hay número, dice por qué: falta la receta, falta la medida en el Menú (o una receta propia) o un insumo no tiene precio.',
        ],
      },
      {
        titulo: 'La receta',
        puntos: [
          'Lleva los insumos con su cantidad, cuánto rinde y el desperdicio, de 0 a 50 %, que se suma al costo. Con Buscar insumo encontrás uno por su nombre y con Agregar insumo sumás un renglón.',
          'Al costado se ve lo que cuesta y deja hoy cada presentación: cambia al guardar la receta.',
          'Si la categoría se vende por peso, la receta rinde en gramos: el cuarto cuesta 250 gramos de la receta. Al guardarla, la receta recuerda si rinde en gramos o en unidades: si después el producto suma una forma de la otra medida, esa forma pide su receta propia.',
          'Editar una venta conserva el costo que guardó cada producto que sigue en la misma forma: solo lo que se suma o cambia de forma toma el costo de hoy.',
          'Lo que cuesta cada insumo sale de Materia prima.',
          'Una presentación que no es un múltiplo, como un café grande, puede tener su receta propia: en Por presentación tocala y guardá su receta. Con Usar la del producto vuelve a usar la general.',
        ],
      },
      {
        titulo: 'Márgenes y agregados',
        puntos: [
          'Margen objetivo: da el Precio sugerido, redondeado hacia arriba a $100. Margen mínimo: debajo de este el producto se marca y avisa en Inicio.',
          'Cuánto es cada forma de venta (la docena, 12; el cuarto, 250 g) sale del Menú, de Cómo se vende en su categoría. Si la cambiás ahí, el costo la sigue al momento.',
          'Agregado: un monto fijo que se suma a una forma, como la caja de la docena. Cambiarlo cambia el costo de todos los productos de esa categoría.',
        ],
      },
      {
        titulo: 'Lo que Inicio avisa',
        puntos: [
          'Inicio avisa los productos debajo del margen mínimo, los productos sin receta y, entre los 5 más vendidos del mes, los que dejan menos que el margen objetivo. Los tres suman en Costos, en el menú de la izquierda, y cada uno lleva a la lista ya filtrada.',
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
          'Es el precio de la última compra cargada con lo que vino, en Gastos, de cualquier proveedor y forma de compra: si la bolsa de 25 kg salió $32.000, el kilo cuesta $1.280.',
          'Si todavía no se compró, vale el Precio de referencia que cambiaste por última vez, de cualquier proveedor.',
          'Si anulás esa compra o le sacás lo que vino, vuelve solo el precio anterior.',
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
          'Últimas compras: de quién, cuántas y a cuánto cada una. Tocá una para ver su gasto.',
          'Recetas que lo usan: cada producto, con su receta o con la receta propia de una presentación.',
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
