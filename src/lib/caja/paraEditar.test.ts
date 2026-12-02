import { describe, expect, it } from 'vitest';
import { datosParaEditar } from './paraEditar';

const cierre = {
  fecha: '2026-10-28',
  turno: 1 as const,
  fondoInicialCentavos: 1000000,
  quedaEnCajaCentavos: 800000,
  comentario: null,
  declarados: { efectivo: 2500050, credito: 0, debito: 0, qr: 1500000, transferencia: 0 },
  retiros: [{ monto_centavos: 500000, quien: 'Dueño', movimiento_id: 'm1' }],
  ingresos: [{ monto_centavos: 200000, detalle: 'Cambio', movimiento_id: null }],
  gastos: [
    { id: 'a', monto_centavos: 120000, descripcion: 'Hielo', anulado: false, categoria_id: 'c1' },
    { id: 'b', monto_centavos: 99000, descripcion: 'Viejo', anulado: true, categoria_id: 'c1' },
  ],
  controles: [],
};

describe('datosParaEditar', () => {
  // Con el pedido 105 cada renglón conserva de dónde vino y cada gasto, su categoría.
  it('vuelve los centavos al texto del formulario y deja afuera los gastos anulados', () => {
    expect(datosParaEditar(cierre)).toEqual({
      fecha: '2026-10-28',
      turno: '1',
      fondoInicial: '10.000',
      efectivo: '25.000,50',
      credito: '',
      debito: '',
      qr: '15.000',
      transferencia: '',
      quedaEnCaja: '8.000',
      comentario: '',
      retiros: [{ monto: '5.000', quien: 'Dueño', movimientoId: 'm1' }],
      ingresos: [{ monto: '2.000', detalle: 'Cambio', movimientoId: '' }],
      gastos: [{ monto: '1.200', descripcion: 'Hielo', categoriaId: 'c1', gastoId: 'a' }],
      vistos: [],
      controles: [],
    });
  });
});
