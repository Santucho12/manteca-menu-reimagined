import { describe, expect, it } from 'vitest';
import { enlaceDeCostos, filtrosDeCostos, vacioDeCostos } from './pantalla';

describe('filtrosDeCostos', () => {
  it('lee el filtro y lo buscado; lo que no entiende vale lo de siempre', () => {
    expect(filtrosDeCostos({ filtro: 'debajo', q: ' café ' })).toEqual({
      filtro: 'debajo',
      q: 'café',
    });
    expect(filtrosDeCostos({ filtro: 'otro', orden: 'nombre' })).toEqual({
      filtro: 'todos',
      q: '',
    });
  });
});

describe('enlaceDeCostos', () => {
  it('arma la URL solo con lo que cambia', () => {
    expect(enlaceDeCostos({ filtro: 'todos', q: '' })).toBe('/admin/costos');
    expect(enlaceDeCostos({ filtro: 'sin_costo', q: 'flor' })).toBe(
      '/admin/costos?filtro=sin_costo&q=flor',
    );
  });
});

describe('vacioDeCostos', () => {
  it('dice por que la lista esta vacia', () => {
    expect(vacioDeCostos('debajo').titulo).toBe('Ningún producto está debajo del mínimo');
    expect(vacioDeCostos('todos').titulo).toBe('Todavía no hay productos en el menú');
  });

  it('con una búsqueda, dice que no encontró', () => {
    expect(vacioDeCostos('todos', 'xyz').titulo).toBe('No encontramos «xyz»');
  });
});
