import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AYUDAS } from '@/lib/panel/ayudas';

// Santiago, 2026-11-29 (pedido 176): Próximos pagos y Pagados muestran hasta 8, con Ver más.
const leer = (archivo: string) => readFileSync(`src/app/admin/(panel)/gastos/${archivo}`, 'utf8');
const temas = () => AYUDAS.gastos.temas.flatMap((tema) => tema.puntos).join(' ');

describe('las tablas de Gastos muestran hasta 8', () => {
  it('cada vista de Próximos pagos muestra 8 y despliega el resto', () => {
    const proximos = leer('Proximos.tsx');
    expect(proximos).toContain('<Desplegable');
    expect(proximos).toContain('visibles={VISIBLES_EN_LAS_TABLAS}');
  });

  it('Pagados muestra 8 de la página y despliega el resto', () => {
    const pagina = leer('page.tsx');
    expect(pagina).toContain('<Desplegable');
    expect(pagina).toContain('visibles={VISIBLES_EN_LAS_TABLAS}');
  });

  it('el paginado de Pagados aparece al desplegar; desde la página 2, arranca abierta', () => {
    const pagina = leer('page.tsx');
    expect(pagina).toContain('pie={');
    expect(pagina).toContain('abiertoAlInicio={lista.pagina > 1}');
    const desplegable = readFileSync('src/components/bento/Desplegable.tsx', 'utf8');
    expect(desplegable).toContain('muestraTodo(total, abierto, visibles)');
  });

  it('el «Cómo funciona» lo cuenta', () => {
    expect(temas()).toContain('las primeras 8');
    expect(temas()).toContain('Las páginas aparecen al desplegarla');
  });
});

// Santiago, 2026-11-29 (pedido 177): las columnas que decían casi siempre lo mismo.
describe('las columnas que se van', () => {
  it('Próximos pagos ya no muestra el medio: se elige al pagar', () => {
    expect(leer('Proximos.tsx')).not.toContain("titulo: 'Medio'");
  });

  // Ni «Origen» ni «Suelto» (Santiago, 2026-11-30, pedido 182).
  it('las dos tablas dicen Frecuencia y Única vez', () => {
    for (const archivo of ['Pagados.tsx', 'Proximos.tsx']) {
      expect(leer(archivo)).toContain("titulo: 'Frecuencia'");
      expect(leer(archivo)).toContain('Única vez');
      expect(leer(archivo)).not.toContain('>Suelto<');
    }
  });

  it('Pagados ya no muestra el estado; lo anulado lo dice debajo del monto y Frecuencia sigue', () => {
    const pagados = leer('Pagados.tsx');
    expect(pagados).not.toContain("titulo: 'Estado'");
    expect(pagados).toContain("titulo: 'Frecuencia'");
    expect(pagados).toContain('{g.anulado ? <Chip>Anulado</Chip> : null}');
  });
});
