import { describe, expect, it } from 'vitest';
import { filasVisibles, muestraTodo, textoDelDesplegable, textoDeVerMas } from './desplegable';

const cinco = ['a', 'b', 'c', 'd', 'e'];

describe('filasVisibles', () => {
  it('cerrado muestra las primeras 3', () => {
    expect(filasVisibles(cinco, false)).toEqual(['a', 'b', 'c']);
  });

  it('abierto muestra todas', () => {
    expect(filasVisibles(cinco, true)).toEqual(cinco);
  });

  it('con 3 o menos muestra todas aunque este cerrado', () => {
    expect(filasVisibles(['a', 'b'], false)).toEqual(['a', 'b']);
  });
});

describe('textoDelDesplegable', () => {
  it('cerrado dice cuantas hay en total', () => {
    expect(textoDelDesplegable(12, false)).toBe('Ver todas (12)');
  });

  it('abierto ofrece volver a cerrarlo', () => {
    expect(textoDelDesplegable(12, true)).toBe('Ver menos');
  });

  it('con 3 o menos no hay nada que desplegar', () => {
    expect(textoDelDesplegable(3, false)).toBeNull();
  });
});

// Pedido 175: en Para clasificar, el botón dice cuántos quedan escondidos.
describe('textoDeVerMas', () => {
  it('cerrado dice cuántos quedan escondidos', () => {
    expect(textoDeVerMas(4, false)).toBe('Ver 1 más');
    expect(textoDeVerMas(9, false)).toBe('Ver 6 más');
  });

  it('abierto dice Ver menos; con 3 o menos no hay botón', () => {
    expect(textoDeVerMas(4, true)).toBe('Ver menos');
    expect(textoDeVerMas(3, false)).toBeNull();
  });
});

// Pedido 176: las tablas de Gastos muestran 8.
describe('con otra cantidad a la vista', () => {
  const doce = Array.from({ length: 12 }, (_, i) => i);
  it('muestra las que se le piden y cuenta las que quedan', () => {
    expect(filasVisibles(doce, false, 8)).toHaveLength(8);
    expect(textoDeVerMas(23, false, 8)).toBe('Ver 15 más');
    expect(textoDeVerMas(8, false, 8)).toBeNull();
  });
});

// Pedido 176: el paginado de Pagados se ve con la lista abierta, o si no hay nada escondido.
describe('muestraTodo', () => {
  it('cerrada y con filas escondidas, no', () => {
    expect(muestraTodo(25, false, 8)).toBe(false);
  });

  it('abierta, o sin nada escondido, sí', () => {
    expect(muestraTodo(25, true, 8)).toBe(true);
    expect(muestraTodo(5, false, 8)).toBe(true);
  });
});
