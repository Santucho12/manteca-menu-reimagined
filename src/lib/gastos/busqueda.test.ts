import { describe, expect, it } from 'vitest';
import { filtroDeBusqueda } from './busqueda';

// Pedido 173: el buscador de Pagados, por descripción, comprobante o proveedor, sin tildes.
describe('el filtro de la búsqueda', () => {
  it('busca sin tildes en la descripción y el comprobante', () => {
    expect(filtroDeBusqueda('Reparación', [])).toBe('busqueda.ilike.%reparacion%');
  });

  it('suma los gastos de los proveedores que coinciden', () => {
    expect(filtroDeBusqueda('molino', ['a', 'b'])).toBe(
      'busqueda.ilike.%molino%,proveedor_id.in.(a,b)',
    );
  });

  it('saca lo que rompería el filtro: comas, paréntesis y comillas', () => {
    expect(filtroDeBusqueda('luz (marzo), "gas"', [])).toBe('busqueda.ilike.%luz marzo gas%');
  });
});
