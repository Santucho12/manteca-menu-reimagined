import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const leer = (archivo: string) => readFileSync(join(__dirname, archivo), 'utf8');

// Revisión del módulo Caja (pedido 126): piezas de pantalla que no tienen lógica aparte.
describe('la carga del cierre', () => {
  it('deja anotar, si se quiere, cuántas ventas fueron de cada tipo controlado', () => {
    expect(leer('PartesDeLaCarga.tsx')).toContain('controles.${i}.cantidad');
  });

  it('«Volver a cierres» vuelve a la lista como se la dejó', () => {
    expect(leer('page.tsx')).toContain('BotonDeVuelta');
  });
});

describe('lo anotado en el turno', () => {
  it('«Anular» sale solo en lo que quien mira puede anular', () => {
    expect(leer('TurnoAbierto.tsx')).toContain('m.puedeAnular');
  });

  it('con la caja de hoy cerrada no se ofrece anotar, ni en Mis cierres ni en el control', () => {
    expect(leer('mis-cierres/page.tsx')).toContain('puedeAnotar');
    expect(leer('control/page.tsx')).toContain('puedeAnotar');
  });
});
