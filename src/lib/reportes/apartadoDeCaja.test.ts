import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-11-28 (pedido 159): en Caja y equipo, Por turno y Por persona van arriba de
// Cierres por día.
const pantalla = readFileSync('src/app/admin/(panel)/reportes/caja/page.tsx', 'utf8');
const lugar = (bloque: string) => pantalla.indexOf(`<${bloque} `);

describe('el orden de Caja y equipo', () => {
  it('cifras, dónde no cierra, por turno, por persona y cierres por día', () => {
    const orden = [
      'CifrasDeCaja',
      'DondeNoCierra',
      'CajaPorTurno',
      'PorPersona',
      'CierresPorDia',
    ].map(lugar);
    expect(orden.every((i) => i > 0)).toBe(true);
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
  });
});

describe('Caja y equipo, retoques de Santiago (pedido 160)', () => {
  const piezas = readFileSync('src/components/reportes/CajaYEquipo.tsx', 'utf8');

  it('Por persona dice Ticket promedio', () => {
    expect(piezas).toContain("titulo: 'Ticket promedio'");
    expect(piezas).not.toContain("titulo: 'Ticket',");
  });

  it('Cierres por día muestra el turno sin color', () => {
    expect(pantalla).not.toContain('TurnoConColor');
  });
});

describe('Caja y equipo sin Lo que se dejó de cobrar (Santiago, 2026-11-28, pedido 160)', () => {
  it('no tiene el bloque ni lo lee', () => {
    expect(pantalla).not.toContain('LoQueNoSeCobro');
    expect(pantalla).not.toContain('loQueNoSeCobro');
  });
});

describe('Caja y equipo, alineado y sin el color del turno (pedido 160)', () => {
  const piezas = readFileSync('src/components/reportes/CajaYEquipo.tsx', 'utf8');

  it('Por turno muestra el turno sin color', () => {
    expect(piezas).not.toContain('TurnoConColor');
  });

  it('cada persona arranca en el mismo lugar: un bloque de ancho fijo, alineado a la izquierda', () => {
    expect(piezas).toContain('flex w-44 max-w-full items-center justify-start gap-2 text-left');
  });

  it('Dónde no cierra deja lugar a las etiquetas, separa las barras y marca el cero', () => {
    expect(pantalla).toContain('anchoDeEtiquetas={190}');
    expect(pantalla).toContain('altoDeBarra={44}');
    expect(pantalla).toContain('conCero');
  });
});

describe('Cierres por día con lo retirado (pedido 163)', () => {
  it('cada cierre dice cuánto se retiró de la caja', () => {
    expect(pantalla).toContain("titulo: 'Retiros'");
    expect(pantalla).toContain('f.cierre.retirosCentavos');
  });
});
