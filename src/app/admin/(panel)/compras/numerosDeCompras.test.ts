import { describe, expect, it } from 'vitest';
import { numerosDeCompras } from './numerosDeCompras';

const resumen = (extra = {}) => ({
  compradoCentavos: 150000,
  pagadoCentavos: 100000,
  porPagarCentavos: 50000,
  vencidoCentavos: 0,
  cantidad: 3,
  ...extra,
});

describe('los números de Compras', () => {
  it('comprado en turquesa, pagado en verde, por pagar en naranja y la cantidad en gris', () => {
    const n = numerosDeCompras(resumen());
    expect(n.map((x) => [x.etiqueta, x.tono])).toEqual([
      ['Comprado', 'turquesa'],
      ['Pagado', 'bien'],
      ['Por pagar', 'naranja'],
      ['Compras', 'apagado'],
    ]);
    expect(n[0]!.valor).toBe('$1.500,00');
  });

  it('con algo vencido, lo por pagar pasa a Vencido, en rojo', () => {
    const [, , tercero] = numerosDeCompras(resumen({ vencidoCentavos: 20000 }));
    expect(tercero).toMatchObject({ etiqueta: 'Vencido', tono: 'mal', valor: '$200,00' });
  });

  it('sin nada por pagar, lo dice en gris', () => {
    const [, , tercero] = numerosDeCompras(resumen({ porPagarCentavos: 0 }));
    expect(tercero).toMatchObject({
      etiqueta: 'Por pagar',
      nota: 'Nada por pagar',
      tono: 'apagado',
    });
  });
});
