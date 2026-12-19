import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filtrosQueSeOfrecen } from '@/lib/costos/conMargenes';

// Costos después de su revisión (Santiago, 2026-11-28).
const leer = (archivo: string) => readFileSync(`src/app/admin/(panel)/costos/${archivo}`, 'utf8');

describe('Costos, después de la revisión', () => {
  it('los números de arriba cuentan todos los productos; la tabla, lo filtrado', () => {
    const pagina = leer('page.tsx');
    expect(pagina).toContain('cifrasDeCostos(todas)');
    expect(pagina).toContain('filtrarCostos(todas, filtros)');
  });

  it('en el celular, cada etiqueta dice de qué forma es', () => {
    expect(leer('TablaDeCostos.tsx')).toContain('<DejaDeLaForma');
  });

  it('el filtro se llama Sin costo, como el número de arriba (Santiago, 2026-11-28)', () => {
    const textos = filtrosQueSeOfrecen(true).map((opcion) => opcion.texto);
    expect(textos).toContain('Sin costo');
    expect(textos).not.toContain('Sin receta');
  });

  it('la nota de Sin costo dice la medida, no las unidades (pedido 140)', () => {
    expect(leer('page.tsx')).toContain('Falta la receta, la medida o un precio');
  });
});
