import { describe, expect, it } from 'vitest';
import { AYUDAS } from './ayudas';
import type { ClaveDeAyuda } from './ayudasDeLaBase';

// Los «Cómo funciona» comparados con sus pantallas (Santiago, 2026-11-26, pedido 126).
const textoDe = (clave: ClaveDeAyuda) =>
  AYUDAS[clave].temas.flatMap((tema) => tema.puntos).join(' ');

const dice = (clave: ClaveDeAyuda, partes: string[]) => {
  for (const parte of partes) expect(textoDe(clave)).toContain(parte);
};
const noDice = (clave: ClaveDeAyuda, partes: string[]) => {
  for (const parte of partes) expect(textoDe(clave)).not.toContain(parte);
};

describe('Vender', () => {
  it('lo elegido toma el color de su categoría y el motivo del precio se pide al cobrar', () => {
    dice('vender', ['color de su categoría', 'Volver al del menú', 'Motivo del precio cambiado']);
    noDice('vender', ['se pinta de violeta', 'escribí el precio nuevo y el motivo']);
  });
});

describe('Ventas', () => {
  it('cuenta la raya de cada turno, el total tachado y lo que ya no está al editar', () => {
    dice('ventas', ['sin cerrar todavía', 'tachado', 'ya no está en el menú', 'comentario']);
    noDice('ventas', ['si pasó por la caja']);
  });
});

describe('Menú', () => {
  it('la medida se elige en «¿Cómo se cuenta?», y «Se vende por» es el nombre', () => {
    dice('menu', ['¿Cómo se cuenta?', 'Por unidades', 'Por peso', 'No se cuenta']);
    noDice('menu', ['en Se vende por elegís']);
  });

  it('al bajar precios la diferencia se lee con su signo', () => {
    dice('aumento', ['Diferencia']);
  });
});

describe('Costos', () => {
  it('cuenta los tres números, el desperdicio y que todas las formas usan la misma receta', () => {
    dice('costos', ['Recargo promedio', 'Sin costo', 'de 0 a 100', 'misma receta']);
  });
});

describe('Materia prima', () => {
  it('la ficha cuenta su bloque de datos y quién lo cargó', () => {
    dice('materia-prima', ['En Datos', 'Cargado por']);
  });
});

describe('Inicio', () => {
  it('la torta junta el resto en Otras y «Ver todo el año» amplía el gráfico ahí mismo', () => {
    dice('inicio', ['las 4 mayores', 'Ver 4 meses']);
    noDice('inicio', ['las 5 categorías', 'Ver gastos y Ver todo el año abren']);
  });
});

describe('Usuarios', () => {
  it('no habla de rechazar: ese botón se sacó (pedido 70)', () => {
    noDice('usuarios', ['Un invitado rechazado no puede', 'se le sacó el acceso antes']);
    dice('usuarios', ['ya no se puede rechazar']);
  });
});

describe('Auditoría', () => {
  it('nombra todas las fichas que muestran «Cargado por»', () => {
    dice('auditoria', ['Cada gasto, venta, proveedor, insumo y producto']);
  });
});

describe('Gastos (revisión del 2026-11-28)', () => {
  it('cuenta los números de arriba, los colores de lo que vence, Por categoría y los fijos', () => {
    dice('gastos', [
      'Marcar como pago',
      'Falta pagar este mes',
      'Próximos 30 días',
      'rojo lo vencido, naranja',
      'Tocá una para ver sus gastos',
      'los pausados al final',
      'Filtrá por categoría',
      'Única vez',
    ]);
  });

  it('lo de una compra se paga y se corrige por lo que vino; la Mercadería no se desactiva', () => {
    dice('gastos', [
      'el monto sale de la compra y no se cambia',
      'No se paga anula la compra',
      'La Mercadería no se desactiva',
      'Editar lo que vino',
      'qué pasó con la diferencia',
    ]);
  });

  it('ya no nombra botones ni lugares que no están', () => {
    noDice('gastos', [
      'Pagado abre una ventana',
      'en rosa',
      'Los pausados quedan abajo',
      'Ver solo esta categoría',
    ]);
  });
});

describe('Costos (revisión del 2026-11-28)', () => {
  it('cuenta las recetas por tamaño, la receta y que los números de arriba son de todo', () => {
    dice('costos', [
      'una receta por tamaño',
      'unidad y peso',
      'te pregunta antes',
      '1 kg = 1.000 g',
      'Bajá para agregar un insumo',
      'cuentan todos los productos',
      'Cuesta, Se vende a y Sugerido',
    ]);
  });

  it('no promete que todo aviso lleva a la lista filtrada', () => {
    noDice('costos', ['cada uno lleva a la lista ya filtrada']);
  });
});

describe('Costos completo (pedido 140)', () => {
  it('la lista: qué es Deja, los colores, los motivos, el buscador y el filtro', () => {
    dice('costos', [
      'Recargo es lo que le ganás al costo',
      'en verde',
      'en rojo',
      'en naranja',
      'Sin precio en el menú',
      'con o sin tildes',
      'Todos los productos',
      'Tocá un producto',
    ]);
  });

  it('la receta: rinde con un ejemplo, quitar, al menos un insumo, desactivado y guardar', () => {
    dice('costos', [
      'una masa que da 40 medialunas rinde 40',
      'el tachito',
      'al menos un insumo',
      'Desactivado en Materia prima',
      'Guardar receta',
      'la última compra',
    ]);
  });

  it('márgenes y packaging: los límites, el lápiz, sin medida y un Guardar por categoría', () => {
    dice('costos', [
      'de 1 a 1000 %',
      'no puede ser más que el objetivo',
      'Gasto en packaging',
      'el lápiz',
      'Sin medida',
      'un solo Guardar',
    ]);
  });

  it('lo vendido guarda su costo', () => {
    dice('costos', ['guarda el costo de ese momento', 'no cambia las ventas']);
  });
});

describe('los avisos de errores de carga en las recetas (pedido 141)', () => {
  it('Costos e Inicio cuentan los tres, con sus números', () => {
    for (const clave of ['costos', 'inicio'] as const) {
      dice(clave, ['100 veces más o menos', 'rinde 1', '1 kg', '30 % o más', '7 días']);
    }
    dice('costos', ['guardala de nuevo sin cambios']);
  });
});

describe('el filtro Sin costo de Costos (pedido 143)', () => {
  it('se llama como el número de arriba y dice qué muestra', () => {
    dice('costos', ['Sin costo, los que tienen alguna forma sin costo']);
    noDice('costos', ['Sin receta, los que todavía no la tienen']);
  });
});

describe('Gastos: el saldo a favor y las notas de crédito (pedido 223)', () => {
  it('cuenta el saldo usado debajo de lo pagado y las notas contadas aparte', () => {
    dice('gastos', ['de saldo a favor · pagaste', '3 gastos · 2 notas de crédito']);
  });
});

describe('La nota de crédito de una compra no paga esa misma compra (pedido 233)', () => {
  it('lo dicen Gastos, Compras y Proveedores', () => {
    for (const modulo of ['gastos', 'compras', 'proveedores'] as const)
      dice(modulo, ['no paga esa misma compra']);
  });

  it('se anula con su compra, y Pagar deuda se explica en Proveedores', () => {
    dice('compras', ['y su nota de crédito']);
    dice('proveedores', ['Pagar deuda', 'de lo más viejo a lo más nuevo']);
  });
});

describe('Vender: las facturas sin elegir cuáles (pedido 226)', () => {
  it('dice que las facturas son una sola tarjeta y se cobran sin elegir cuáles', () => {
    dice('vender', ['Facturas es una sola tarjeta', 'sin elegir cuáles']);
  });
});

describe('La ficha de la compra dice cuánto se pagó (pedido 235)', () => {
  it('lo explica el módulo Compras', () => {
    dice('compras', ['cuánto fue con saldo a favor', 'cuánto falta']);
  });
});

describe('La lista de Compras dice Pagada en parte (pedido 237)', () => {
  it('lo explica el módulo Compras, con lo que falta en Por pagar', () => {
    dice('compras', ['Pagada en parte', 'lo que falta suma en Por pagar']);
  });
});
