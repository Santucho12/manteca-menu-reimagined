import { describe, expect, it } from 'vitest';
import { avisoDeMercaderia, enlaceACargarConLoQueVino, muestraProveedor } from './proveedor';

const categorias = [
  { id: 'merca', nombre: 'Mercadería', activo: true, pide_proveedor: true },
  { id: 'luz', nombre: 'Servicios', activo: true, pide_proveedor: false },
];
const nuevo = { categoriaId: '', proveedorId: '' };

describe('muestraProveedor', () => {
  it('si la categoría elegida lo pide', () => {
    expect(muestraProveedor(categorias, 'merca', nuevo)).toBe(true);
    expect(muestraProveedor(categorias, 'luz', nuevo)).toBe(false);
    expect(muestraProveedor(categorias, '', nuevo)).toBe(false);
  });

  it('si el gasto ya tenía uno y no le cambiaron la categoría', () => {
    expect(muestraProveedor(categorias, 'luz', { categoriaId: 'luz', proveedorId: 'p' })).toBe(
      true,
    );
    expect(muestraProveedor(categorias, 'luz', { categoriaId: 'merca', proveedorId: 'p' })).toBe(
      false,
    );
  });
});

describe('enlaceACargarConLoQueVino', () => {
  it('lleva el proveedor y la fecha que ya se eligieron', () => {
    expect(enlaceACargarConLoQueVino({ proveedorId: 'p1', fecha: '2026-11-20' })).toBe(
      '/admin/gastos/mercaderia?proveedor=p1&fecha=2026-11-20',
    );
    expect(enlaceACargarConLoQueVino({ proveedorId: '', fecha: '' })).toBe(
      '/admin/gastos/mercaderia',
    );
  });
});

describe('avisoDeMercaderia', () => {
  // La Mercaderia se reconoce por su marca, aunque la hayan renombrado (pedido 118).
  const categorias = [
    { id: 'merca', nombre: 'Insumos', es_mercaderia: true },
    { id: 'luz', nombre: 'Servicios', es_mercaderia: false },
  ];

  it('en la Mercaderia, aunque se llame de otra forma, ofrece cargarla con lo que vino', () => {
    expect(avisoDeMercaderia(categorias, 'merca')).toBe(
      'Así cuenta en el resultado, pero no cambia el precio de ningún insumo. Para que lo cambie, cargala con lo que vino.',
    );
  });

  it('en otra categoria no dice nada', () => {
    expect(avisoDeMercaderia(categorias, 'luz')).toBeNull();
    expect(avisoDeMercaderia(categorias, '')).toBeNull();
  });

  // Su enlace carga un gasto nuevo: en la ficha de uno que ya existe lo contaria dos veces.
  // Ahi se le agrega lo que vino, desde su bloque.
  it('en la ficha de un gasto que ya existe no avisa', () => {
    expect(avisoDeMercaderia(categorias, 'merca', { nuevo: false })).toBeNull();
    expect(avisoDeMercaderia(categorias, 'merca', { nuevo: true })).not.toBeNull();
  });
});
