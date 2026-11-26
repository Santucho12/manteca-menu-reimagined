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
          'Cada producto muestra, por presentación, el costo, el precio del menú, la ganancia en pesos y en porcentaje y el Precio sugerido.',
          'Por defecto va del que menos deja al que más. También se puede ordenar por nombre.',
          'Debajo del mínimo muestra los que dejan menos que el Margen mínimo; Sin receta, los que todavía no la tienen.',
          'Si no hay número, dice por qué: falta la receta, falta la medida en el Menú (o una receta propia) o un insumo no tiene precio.',
        ],
      },
      {
        titulo: 'La receta',
        puntos: [
          'Lleva los insumos con su cantidad, cuánto rinde y el desperdicio, que se suma al costo.',
          'Si la categoría se vende por peso, la receta rinde en gramos: el cuarto cuesta 250 gramos de la receta.',
          'Lo que cuesta cada insumo sale de Materia prima.',
          'Una presentación que no es un múltiplo, como un café grande, puede tener su receta propia.',
        ],
      },
      {
        titulo: 'Ajustes',
        puntos: [
          'Margen objetivo: da el Precio sugerido, redondeado hacia arriba a $100. Margen mínimo: debajo de este el producto se marca y avisa en Inicio.',
          'Cuánto es cada forma de venta (la docena, 12; el cuarto, 250 g) sale del Menú, de Cómo se vende en su categoría. Si la cambiás ahí, el costo la sigue al momento.',
          'Agregado: un monto fijo que se suma a una forma, como la caja de la docena. Cambiarlo cambia el costo de todos los productos de esa categoría.',
        ],
      },
    ],
  },
  'materia-prima': {
    titulo: 'Cómo funciona Materia prima',
    introduccion:
      'Acá tenés los insumos que usás y lo que cuesta cada uno hoy. Con eso se calcula después cuánto te cuesta cada producto.',
    temas: [
      {
        titulo: 'La lista',
        puntos: [
          'Muestra el nombre, en qué se mide y el costo de hoy. Va de a 25 por página.',
          'Lo que se mide en gramos se muestra por kilo, y lo que se mide en mililitros, por litro: se lee mejor que por gramo.',
          'De dónde sale el costo dice si viene del Precio de referencia o de la última compra. Sin precio, todavía no tiene costo.',
          'En Buscar por nombre escribí parte del nombre y apretá Buscar.',
        ],
      },
      {
        titulo: 'Cargar un insumo',
        puntos: [
          'Va el nombre y En qué se mide: gramos, mililitros o unidades. Es como se cuenta en una receta.',
          'Si ya hay uno con el mismo nombre, el sistema te avisa y te deja seguir.',
        ],
      },
      {
        titulo: 'Las formas de compra',
        puntos: [
          'Un insumo se compra de distintas formas y a distintos proveedores: la bolsa de 25 kg a uno y la de 50 kg a otro.',
          'Cuánto trae se escribe en la unidad del insumo: una bolsa de 25 kg trae 25.000 gramos.',
          'El Precio de referencia es lo que sale, cargado a mano. Vale el de la forma que cambiaste por última vez.',
        ],
      },
      {
        titulo: 'Desactivados',
        puntos: [
          'Un insumo o una forma de compra no se borran: se desactivan. Una forma desactivada no cuenta para el costo.',
          'Con Ver desactivados los ves, y desde su ficha los podés reactivar.',
        ],
      },
    ],
  },
};
