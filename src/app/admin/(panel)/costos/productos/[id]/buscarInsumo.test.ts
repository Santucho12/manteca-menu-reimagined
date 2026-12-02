import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { titulosDeLaReceta } from '@/lib/costos/resumenDeReceta';

// La receta ya no tiene buscador de insumos: se eligen en cada renglón (Santiago, 2026-11-28).
describe('la receta sin buscador de insumos', () => {
  it('no tiene el campo Buscar insumo', () => {
    const fuente = readFileSync(
      'src/app/admin/(panel)/costos/productos/[id]/FormularioDeReceta.tsx',
      'utf8',
    );
    expect(fuente).not.toContain('Buscar insumo');
    expect(fuente).not.toContain('buscarInsumos');
  });

  it('aclara que la lista es la materia prima que lleva la receta', () => {
    const fuente = readFileSync(
      'src/app/admin/(panel)/costos/productos/[id]/FormularioDeReceta.tsx',
      'utf8',
    );
    expect(fuente).toContain('titulo={titulos.materiaPrima}');
    expect(titulosDeLaReceta(null).materiaPrima).toBe('Materia prima que lleva');
  });

  it('con 3 insumos o más, arriba indica bajar para agregar uno; el botón queda solo abajo', () => {
    const fuente = readFileSync(
      'src/app/admin/(panel)/costos/productos/[id]/FormularioDeReceta.tsx',
      'utf8',
    );
    expect(fuente).toContain('renglones.fields.length >= 3');
    expect(fuente).toContain('Bajá para agregar un insumo');
    expect(fuente.match(/Agregar insumo/g)).toHaveLength(1);
  });

  it('no tiene la sección de receta por forma: todas usan la misma (Santiago, 2026-11-28)', () => {
    const pagina = readFileSync('src/app/admin/(panel)/costos/productos/[id]/page.tsx', 'utf8');
    expect(pagina).not.toContain('¿Qué receta usa cada forma?');
  });

  it('con recetas por tamaño, cada una se ve y se edita en la misma página', () => {
    const pagina = readFileSync('src/app/admin/(panel)/costos/productos/[id]/page.tsx', 'utf8');
    expect(pagina).toContain('recetaPorTamano(receta)');
    expect(pagina).not.toContain('RecetasPorTamano');
  });
});
