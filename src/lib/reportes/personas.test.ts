import { describe, expect, it } from 'vitest';
import type { CajaDePersona } from './caja';
import { detalleDeLaPersona, filasPorPersona, type PersonaLeida } from './personas';

const leida = (p: Partial<PersonaLeida>): PersonaLeida => ({
  persona_id: null,
  persona: 'Sin persona',
  ventas: 0,
  monto_centavos: 0,
  descuento_centavos: 0,
  anuladas: 0,
  anulado_centavos: 0,
  editadas: 0,
  ...p,
});
const caja = (p: Partial<CajaDePersona>): CajaDePersona => ({
  persona: '',
  cierres: 0,
  conDiferencia: 0,
  faltanteCentavos: 0,
  sobranteCentavos: 0,
  ...p,
});

describe('filasPorPersona', () => {
  it('junta lo que cobró cada uno con sus cierres; sin persona, al final', () => {
    const filas = filasPorPersona(
      [
        leida({ persona: 'Sin persona', ventas: 1, monto_centavos: 900000 }),
        leida({
          persona_id: 'id-ana',
          persona: 'Ana',
          ventas: 2,
          monto_centavos: 300001,
          descuento_centavos: 15000,
          anuladas: 1,
          anulado_centavos: 300000,
          editadas: 1,
        }),
      ],
      new Map([
        [
          'id-ana',
          caja({ persona: 'Ana', cierres: 2, conDiferencia: 1, faltanteCentavos: 530000 }),
        ],
        ['id-beto', caja({ persona: 'Beto', cierres: 1, sobranteCentavos: 100 })],
      ]),
    );
    expect(filas).toEqual([
      {
        clave: 'id-ana',
        persona: 'Ana',
        ventas: 2,
        montoCentavos: 300001,
        ticketCentavos: 150001,
        descuentoCentavos: 15000,
        anuladas: 1,
        anuladoCentavos: 300000,
        editadas: 1,
        cierres: 2,
        conDiferencia: 1,
        faltanteCentavos: 530000,
        sobranteCentavos: 0,
      },
      expect.objectContaining({
        clave: 'id-beto',
        persona: 'Beto',
        ventas: 0,
        ticketCentavos: null,
        cierres: 1,
        sobranteCentavos: 100,
      }),
      expect.objectContaining({
        clave: 'sin-persona',
        persona: 'Sin persona',
        montoCentavos: 900000,
        cierres: 0,
      }),
    ]);
  });
});

describe('detalleDeLaPersona', () => {
  it('lo que cobró y sus cierres, «1 cierre» en singular (pedido 238)', () => {
    expect(detalleDeLaPersona({ montoCentavos: 11_369_920, cierres: 1 })).toBe(
      'cobró $113.699,20 · 1 cierre',
    );
    expect(detalleDeLaPersona({ montoCentavos: 600_000, cierres: 0 })).toBe(
      'cobró $6.000,00 · 0 cierres',
    );
  });
});
