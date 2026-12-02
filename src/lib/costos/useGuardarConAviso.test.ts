import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-11-28: al guardar, la pantalla avisa que está recalculando los números y recién
// dice que guardó cuando los nuevos ya llegaron.
const hook = readFileSync('src/lib/costos/useGuardarConAviso.ts', 'utf8');
const vista = readFileSync('src/components/panel/VistaQueSeRecalcula.tsx', 'utf8');
const receta = readFileSync(
  'src/app/admin/(panel)/costos/productos/[id]/FormularioDeReceta.tsx',
  'utf8',
);

describe('guardar y recalcular', () => {
  it('espera a que lleguen los números nuevos antes de decir que guardó', () => {
    expect(hook).toContain('useTransition');
    expect(hook).toContain('startTransition(() => router.refresh())');
    expect(hook).toContain('recalculando');
  });

  it('mientras tanto, la vista se atenúa y dice que está recalculando', () => {
    expect(vista).toContain('aria-busy={recalculando}');
    expect(vista).toContain('Recalculando los números…');
    expect(vista).toContain('role="status"');
  });

  it('la receta usa la vista que se recalcula y avisa cuando los números están al día', () => {
    expect(receta).toContain('<VistaQueSeRecalcula');
    expect(receta).toContain('guardado.enviando || guardado.recalculando');
    expect(receta).toContain('Guardamos la receta. Los números ya están al día.');
  });
});
