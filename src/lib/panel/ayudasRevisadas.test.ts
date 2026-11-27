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
  it('cuenta los tres números, el desperdicio y cómo dar y sacar una receta propia', () => {
    dice('costos', [
      'Ganancia promedio',
      'Sin costo',
      'de 0 a 50',
      'Por presentación',
      'Usar la del producto',
      'Buscar insumo',
    ]);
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
