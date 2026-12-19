import { describe, expect, it } from 'vitest';
import { filtroPermitido, filtrosQueSeOfrecen, titulosDeCostos } from './conMargenes';

// El encargado ve lo que cuesta y a cuánto se vende; los recargos son del admin (pedido 231).
describe('Costos con y sin recargos', () => {
  it('el admin ve las siete columnas; sin recargos quedan cuatro', () => {
    expect(titulosDeCostos(true)).toEqual([
      'Producto',
      'Presentación',
      'Costo',
      'Precio',
      'Ganancia',
      'Recargo',
      'Sugerido',
    ]);
    expect(titulosDeCostos(false)).toEqual(['Producto', 'Presentación', 'Costo', 'Precio']);
  });

  it('sin recargos no se ofrece «Debajo del mínimo»', () => {
    const textos = (conMargenes: boolean) => filtrosQueSeOfrecen(conMargenes).map((o) => o.texto);
    expect(textos(true)).toEqual(['Todos los productos', 'Debajo del mínimo', 'Sin costo']);
    expect(textos(false)).toEqual(['Todos los productos', 'Sin costo']);
  });

  it('si igual llega ese filtro por la dirección, se ven todos', () => {
    expect(filtroPermitido('debajo', true)).toBe('debajo');
    expect(filtroPermitido('debajo', false)).toBe('todos');
    expect(filtroPermitido('sin_costo', false)).toBe('sin_costo');
  });
});
