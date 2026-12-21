import { describe, expect, it } from 'vitest';
import {
  cambiosDe,
  enlaceDe,
  nombreDeAccion,
  nombreDelDato,
  resumenDe,
  type RegistroDeAuditoria,
} from './textos';

const CATEGORIA = '6f1c1e0a-2b1d-4c1e-9a6b-1f2e3d4c5b6a';
const PERSONA = '7a2d2f1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';
const nombres = new Map([
  [CATEGORIA, 'Alquiler'],
  [PERSONA, 'Prueba Admin'],
]);

function registro(cambios: Partial<RegistroDeAuditoria>): RegistroDeAuditoria {
  return {
    id: 1,
    fecha: '2026-10-09T15:30:00Z',
    tabla: 'gastos',
    registro_id: 'gasto-1',
    accion: 'cambio',
    usuario_id: PERSONA,
    antes: null,
    despues: null,
    motivo: null,
    ...cambios,
  };
}

// Pedido 243: editar una venta mostraba el código de la base y los centavos.
describe('los cambios se leen en palabras', () => {
  it('los pagos y los productos de una venta', () => {
    const editada = registro({
      tabla: 'ventas',
      antes: {
        pagos: [{ medio: 'efectivo', monto_centavos: 250000 }],
        renglones: [{ cantidad: 1, descripcion: 'Budín', subtotal_centavos: 250000 }],
      },
      despues: {
        pagos: [{ medio: 'debito', monto_centavos: 500000 }],
        renglones: [{ cantidad: 2, descripcion: 'Budín', subtotal_centavos: 500000 }],
      },
    });
    expect(cambiosDe(editada, nombres)).toEqual([
      { campo: 'Pagado con', antes: 'Efectivo $2.500,00', despues: 'Tarjeta de débito $5.000,00' },
      { campo: 'Productos', antes: '1 × Budín', despues: '2 × Budín' },
    ]);
  });

  it('lo que se lee igual antes y después no es un cambio', () => {
    const editada = registro({
      tabla: 'ventas',
      antes: { canal_id: PERSONA, total_centavos: 100 },
      despues: { canal_id: PERSONA, total_centavos: 200 },
    });
    expect(cambiosDe(editada, nombres).map((c) => c.campo)).toEqual(['Total']);
    expect(resumenDe(editada)).toBe('Total');
  });

  it('un número con decimales va con coma, y nunca se muestra el código de la base', () => {
    const cambio = registro({
      antes: { rinde: 1.5, columna_nueva: { a: 1 } },
      despues: { rinde: 2, columna_nueva: { a: 2 } },
    });
    expect(cambiosDe(cambio, nombres)).toEqual([{ campo: 'Rinde', antes: '1,5', despues: '2' }]);
  });
});

describe('adónde lleva y cómo se llama (pedido 243)', () => {
  it('una venta lleva a su ficha, y lo suyo también', () => {
    expect(enlaceDe(registro({ tabla: 'ventas', registro_id: 'v1' }))).toBe('/admin/ventas/v1');
    const pago = registro({ tabla: 'pagos_de_venta', despues: { venta_id: 'v1' } });
    expect(enlaceDe(pago)).toBe('/admin/ventas/v1');
    expect(enlaceDe({ ...pago, tabla: 'renglones_de_venta' })).toBe('/admin/ventas/v1');
    expect(enlaceDe(registro({ tabla: 'renglones_de_venta' }))).toBe('/admin/ventas');
  });

  it('un renglón que no dice de qué compra es lleva a Compras', () => {
    expect(enlaceDe(registro({ tabla: 'renglones_de_compra' }))).toBe('/admin/compras');
  });

  it('un tipo de venta que se sacó conserva su nombre', () => {
    const baja = registro({
      tabla: 'canales_de_venta',
      registro_id: 'k1',
      accion: 'baja',
      antes: { nombre: 'Cheaf' },
    });
    expect(nombreDelDato(baja, new Map())).toBe('Cheaf');
    expect(nombreDeAccion('baja')).toBe('Baja');
  });
});
