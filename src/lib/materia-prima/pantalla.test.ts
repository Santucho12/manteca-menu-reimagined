import { describe, expect, it } from 'vitest';
import {
  detalleDelInsumo,
  OPCIONES_DE_UNIDAD,
  enlaceDeInsumos,
  equivalenciaDelContenido,
  etiquetaDelContenido,
  filtrosDeInsumos,
  textoDeUnidad,
  vacioDeInsumos,
} from './pantalla';

const PROVEEDOR = '0b8f3c2e-5d1a-4c7e-9f2b-1a2b3c4d5e6f';

describe('filtrosDeInsumos', () => {
  it('lee la busqueda, los desactivados y la pagina de la URL', () => {
    expect(filtrosDeInsumos({ q: ' harina ', desactivados: '1', pagina: '2' })).toEqual({
      busqueda: 'harina',
      desactivados: true,
      pagina: 2,
      proveedor: null,
    });
  });

  it('sin nada, la primera pagina de los activos', () => {
    expect(filtrosDeInsumos({})).toEqual({
      busqueda: null,
      desactivados: false,
      pagina: 1,
      proveedor: null,
    });
  });

  // Filtrar por proveedor: los insumos que se le compran (Santiago, 2026-11-24).
  it('lee el proveedor si es un id; si no, lo ignora', () => {
    expect(filtrosDeInsumos({ proveedor: PROVEEDOR }).proveedor).toBe(PROVEEDOR);
    expect(filtrosDeInsumos({ proveedor: 'cualquier-cosa' }).proveedor).toBeNull();
  });
});

describe('enlaceDeInsumos', () => {
  it('arma la URL solo con lo que cambia', () => {
    const nada = { busqueda: null, desactivados: false, pagina: 1, proveedor: null };
    expect(enlaceDeInsumos(nada)).toBe('/admin/materia-prima');
    expect(enlaceDeInsumos({ ...nada, busqueda: 'leche', desactivados: true, pagina: 3 })).toBe(
      '/admin/materia-prima?q=leche&desactivados=1&pagina=3',
    );
    expect(enlaceDeInsumos({ ...nada, proveedor: PROVEEDOR })).toBe(
      `/admin/materia-prima?proveedor=${PROVEEDOR}`,
    );
  });
});

// A donde lleva el aviso de Inicio de los insumos sin precio (pedido 120).
describe('el filtro Sin precio en recetas', () => {
  const nada = { busqueda: null, desactivados: false, pagina: 1, proveedor: null };

  it('se lee de la URL y se conserva en el enlace', () => {
    expect(filtrosDeInsumos({ sin_precio: '1' }).sinPrecio).toBe(true);
    expect(filtrosDeInsumos({ sin_precio: 'si' }).sinPrecio).toBeUndefined();
    expect(enlaceDeInsumos({ ...nada, sinPrecio: true })).toBe('/admin/materia-prima?sin_precio=1');
  });

  it('con la lista vacia dice que no falta ningun precio', () => {
    expect(vacioDeInsumos({ ...nada, sinPrecio: true }).titulo).toBe('No falta ningún precio');
  });
});

describe('unidades de uso', () => {
  it('se nombran como en la pantalla', () => {
    expect(textoDeUnidad('g')).toBe('Gramos');
    expect(textoDeUnidad('ml')).toBe('Mililitros');
    expect(textoDeUnidad('unidad')).toBe('Unidades');
    expect(OPCIONES_DE_UNIDAD.map((opcion) => opcion.valor)).toEqual(['g', 'ml', 'unidad']);
  });

  it('el contenido se pide en la unidad del insumo', () => {
    expect(etiquetaDelContenido('g')).toBe('Cuánto trae, en gramos');
    expect(etiquetaDelContenido('unidad')).toBe('Cuánto trae, en unidades');
  });
});

describe('vacioDeInsumos', () => {
  it('dice por que la lista esta vacia', () => {
    const base = { busqueda: null, desactivados: false, pagina: 1, proveedor: null };
    expect(vacioDeInsumos({ ...base, busqueda: 'x' }).titulo).toBe('No se encontraron insumos');
    expect(vacioDeInsumos({ ...base, desactivados: true }).titulo).toBe(
      'No hay insumos desactivados',
    );
    expect(vacioDeInsumos(base).texto).toBe('Cargá el primero con Nuevo insumo.');
  });
});

describe('equivalenciaDelContenido', () => {
  it('sin nada escrito, recuerda cuanto es un kilo o un litro', () => {
    expect(equivalenciaDelContenido('', 'g')).toBe('1 kg = 1.000 g');
    expect(equivalenciaDelContenido('', 'ml')).toBe('1 litro = 1.000 ml');
  });

  it('con mil o mas, lo pasa a kilos o litros', () => {
    expect(equivalenciaDelContenido('25.000', 'g')).toBe('Son 25 kg');
    expect(equivalenciaDelContenido('1500', 'g')).toBe('Son 1,5 kg');
    expect(equivalenciaDelContenido('2.250', 'ml')).toBe('Son 2,25 litros');
    expect(equivalenciaDelContenido('1.000', 'ml')).toBe('Son 1 litro');
  });

  it('con menos de mil o algo que no se entiende, vuelve al recordatorio', () => {
    expect(equivalenciaDelContenido('500', 'g')).toBe('1 kg = 1.000 g');
    expect(equivalenciaDelContenido('abc', 'ml')).toBe('1 litro = 1.000 ml');
  });

  it('en unidades no hay nada que convertir', () => {
    expect(equivalenciaDelContenido('30', 'unidad')).toBeUndefined();
  });
});

describe('detalleDelInsumo', () => {
  it('la unidad y en cuántas recetas está, «1 receta» en singular (pedido 238)', () => {
    expect(detalleDelInsumo({ unidad_de_uso: 'g', recetas: 1 })).toBe('Gramos · en 1 receta');
    expect(detalleDelInsumo({ unidad_de_uso: 'ml', recetas: 3 })).toBe('Mililitros · en 3 recetas');
  });
});
