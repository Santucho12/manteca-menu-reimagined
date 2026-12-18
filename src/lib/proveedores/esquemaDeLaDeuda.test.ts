import { describe, expect, it } from 'vitest';
import { datosDeLaDeuda, esquemaDeLaDeuda } from './esquemaDeLaDeuda';

const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const escrito = {
  proveedorId: U(1),
  ids: [U(2), U(3)],
  monto: '350.000',
  credito: '',
  medioDePago: 'transferencia',
  fecha: '2026-12-17',
  comprobante: '',
  clave: U(4),
};

describe('el formulario de Pagar deuda (pedido 227)', () => {
  it('pasa a centavos lo escrito', () => {
    const datos = esquemaDeLaDeuda('2026-12-17').parse(escrito);
    expect(datosDeLaDeuda(datos)).toMatchObject({
      montoCentavos: 35_000_000,
      creditoCentavos: 0,
      comprobante: null,
      ids: [U(2), U(3)],
    });
  });

  it('pide algo tildado, un monto y el medio', () => {
    const r = esquemaDeLaDeuda('2026-12-17').safeParse({
      ...escrito,
      ids: [],
      monto: '0',
      medioDePago: '',
    });
    expect(r.success).toBe(false);
    const campos = r.error!.issues.map((i) => i.path[0]);
    expect(campos).toEqual(expect.arrayContaining(['ids', 'monto', 'medioDePago']));
  });
});
