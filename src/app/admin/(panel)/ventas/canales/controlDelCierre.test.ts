import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AYUDAS_DEL_NEGOCIO } from '@/lib/panel/ayudasDelNegocio';

// Revisión del módulo Ventas (pedido 126): el admin elige qué tipos se controlan en el cierre.
const leer = (archivo: string) => readFileSync(join(__dirname, archivo), 'utf8');

describe('Tipos de venta: control en el cierre', () => {
  it('cada tipo menos Local tiene su interruptor', () => {
    const acciones = leer('AccionesDeCanal.tsx');
    expect(acciones).toContain('cambiarControlDeCanalDesdeElPanel');
    expect(acciones).toContain('se controla en el cierre');
    expect(acciones).toContain('deSistema ? null');
  });

  it('un cierre ya guardado se edita con los tipos que hoy se controlan', () => {
    const editar = readFileSync(join(__dirname, '../../caja/cierres/[id]/editar/page.tsx'), 'utf8');
    expect(editar).toContain('seControla');
  });

  it('el «Cómo funciona» dice que se elige y qué pasa al apagar uno', () => {
    const texto = AYUDAS_DEL_NEGOCIO.canales!.temas.flatMap((t) => t.puntos).join(' ');
    expect(texto).toContain('Se controla en el cierre');
    expect(texto).toContain('los cierres ya guardados');
    expect(texto).not.toContain('Todos los tipos, salvo Local, se controlan');
  });
});
