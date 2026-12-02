import { describe, expect, it } from 'vitest';
import { avisosDeInicio } from './avisos';
import { avisosDeRecetas, numeroDeRecetas } from './avisosDeRecetas';
import type { CasosDeRecetas } from './casosDeRecetas';

// Pedido 141: los avisos de Costos que detectan errores de carga en las recetas.
const casos = (cambios: Partial<CasosDeRecetas>): CasosDeRecetas => ({
  cantidadesRaras: [],
  rindesSospechosos: [],
  cambiosFuertes: [],
  ...cambios,
});
const uno = (cambios: Partial<CasosDeRecetas>) => avisosDeRecetas(casos(cambios))[0]!;
const rara = (productoId: string, producto: string) => ({
  productoId,
  producto,
  insumo: 'Manteca',
  unidad: 'g' as const,
  cantidad: 600_000,
  habitual: 330,
});

describe('avisos de recetas', () => {
  it('sin nada que atender no hay avisos', () => {
    expect(avisosDeRecetas(casos({}))).toEqual([]);
    expect(avisosDeRecetas()).toEqual([]);
  });

  it('una cantidad sospechosa lleva a su receta; varias, a Costos', () => {
    expect(uno({ cantidadesRaras: [rara('m', 'Medialuna')] })).toEqual(
      expect.objectContaining({
        texto: 'Medialuna lleva 600.000 g de Manteca: en tus otras recetas, alrededor de 330 g.',
        enlace: '/admin/costos/productos/m',
        accion: 'Ver la receta',
        seccion: 'costos',
        cantidad: 1,
      }),
    );
    const varias = uno({ cantidadesRaras: [rara('m', 'Medialuna'), rara('c', 'Croissant')] });
    expect(varias.texto).toBe('2 cantidades de tus recetas parecen mal cargadas.');
    expect(varias.enlace).toBe('/admin/costos');
    expect(varias.detalle).toBe('Medialuna · Manteca, Croissant · Manteca.');
  });

  it('un rinde 1 sospechoso pregunta si falta cargar cuánto rinde', () => {
    const aviso = uno({
      rindesSospechosos: [{ productoId: 'c', producto: 'Chipa', gramos: 2300 }],
    });
    expect(aviso.texto).toBe('La receta de Chipa rinde 1 y lleva 2.300 g de insumos.');
    expect(aviso.detalle).toContain('¿Falta poner cuánto rinde?');
    expect(aviso.enlace).toBe('/admin/costos/productos/c');
  });

  it('un cambio fuerte dice cuánto subió o bajó y cómo se saca', () => {
    const sube = uno({
      cambiosFuertes: [{ productoId: 'k', producto: 'Cortado', porcentaje: 60 }],
    });
    expect(sube.texto).toBe('Cambiaste la receta de Cortado y ahora cuesta 60 % más.');
    expect(sube.detalle).toContain('guardala de nuevo');
    const baja = uno({
      cambiosFuertes: [{ productoId: 'k', producto: 'Cortado', porcentaje: -45.5 }],
    });
    expect(baja.texto).toBe('Cambiaste la receta de Cortado y ahora cuesta 45,5 % menos.');
  });

  it('suman en Costos y aparecen en Inicio', () => {
    const todos = casos({
      cantidadesRaras: [rara('m', 'Medialuna')],
      rindesSospechosos: [{ productoId: 'c', producto: 'Chipa', gramos: 2300 }],
      cambiosFuertes: [
        { productoId: 'k', producto: 'Cortado', porcentaje: 60 },
        { productoId: 'l', producto: 'Lágrima', porcentaje: 35 },
      ],
    });
    expect(numeroDeRecetas(todos)).toBe(4);
    expect(numeroDeRecetas()).toBe(0);
    const enInicio = avisosDeInicio({
      conDiferencia: { cantidad: 0, desde: null },
      ayerSinCierre: null,
      pendientes: 0,
      sinClasificar: { cantidad: 0, desde: null, categoriaId: null },
      recetas: todos,
    });
    expect(enInicio.filter((a) => a.seccion === 'costos')).toHaveLength(3);
  });
});
