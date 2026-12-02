import { describe, expect, it } from 'vitest';
import {
  cambiosDelPorPagar,
  enlaceDelPorPagar,
  leerClave,
  type DatosDePorPagar,
} from './editarPorPagar';
import { noSePaga } from './montoDeCompra';

const FIJO = '11111111-1111-4111-8111-111111111111';
const SUELTO = '22222222-2222-4222-8222-222222222222';
const item = {
  porPagarId: null,
  fijoId: null,
  vencimiento: '2026-12-05',
  fecha: '2026-12-05',
  compraId: null,
};

describe('adónde lleva cada fila de Próximos pagos (pedido 185)', () => {
  it('lo anotado, a su edición', () => {
    expect(enlaceDelPorPagar({ ...item, porPagarId: SUELTO })).toBe(
      `/admin/gastos/por-pagar/${SUELTO}`,
    );
  });

  it('el próximo pago de un fijo, con el fijo y su fecha', () => {
    expect(enlaceDelPorPagar({ ...item, fijoId: FIJO })).toBe(
      `/admin/gastos/por-pagar/${FIJO}_2026-12-05`,
    );
  });

  it('un fijo pausado, a su ficha; lo quitado, a ningún lado', () => {
    expect(enlaceDelPorPagar({ ...item, fijoId: FIJO, pausado: true })).toBe(
      `/admin/gastos/fijos/${FIJO}`,
    );
    expect(enlaceDelPorPagar({ ...item, porPagarId: SUELTO, quitado: true })).toBeUndefined();
  });

  it('la dirección se vuelve a leer, y lo inventado no', () => {
    expect(leerClave(SUELTO)).toEqual({ porPagarId: SUELTO });
    expect(leerClave(`${FIJO}_2026-12-05`)).toEqual({
      fijoId: FIJO,
      vencimientoDelFijo: '2026-12-05',
    });
    expect(leerClave('cualquier-cosa')).toBeNull();
    expect(leerClave(`${FIJO}_2026-13-45`)).toBeNull();
  });
});

const datos: DatosDePorPagar = {
  porPagarId: SUELTO,
  fecha: '2027-01-10',
  categoriaId: FIJO,
  monto: '1.500,50',
  descripcion: '  Flete  ',
  proveedorId: '',
  medioDePago: '',
};

const columnas = (como: { esFijo: boolean; deCompra: boolean }) =>
  Object.keys(cambiosDelPorPagar(datos, como)).sort();

describe('qué columnas cambia cada caso', () => {
  it('de única vez, todas', () => {
    expect(cambiosDelPorPagar(datos, { esFijo: false, deCompra: false })).toEqual({
      vencimiento: '2027-01-10',
      categoria_id: FIJO,
      proveedor_id: null,
      monto_centavos: 150050,
      descripcion: 'Flete',
      medio_de_pago: null,
    });
  });

  it('de un fijo, solo monto, descripción y medio', () => {
    expect(columnas({ esFijo: true, deCompra: false })).toEqual([
      'descripcion',
      'medio_de_pago',
      'monto_centavos',
    ]);
  });

  it('de una compra, solo fecha, descripción y medio', () => {
    expect(columnas({ esFijo: false, deCompra: true })).toEqual([
      'descripcion',
      'medio_de_pago',
      'vencimiento',
    ]);
  });
});

describe('«No se paga» en un fijo adelantado al editarlo', () => {
  const adelantado = { ...item, porPagarId: SUELTO, fijoId: FIJO };

  it('sigue bloqueado hasta que vence', () => {
    expect(noSePaga(adelantado, '2026-11-30')).toBeNull();
  });

  it('se habilita el día que vence', () => {
    expect(noSePaga(adelantado, '2026-12-05')).toEqual({ id: SUELTO, deCompra: false });
  });
});
