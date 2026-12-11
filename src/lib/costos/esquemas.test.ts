import { describe, expect, it } from 'vitest';
import {
  agregadoParaLaBase,
  esquemaPreparacion,
  preparacionParaLaBase,
  esquemaAgregado,
  esquemaPackagingDeCategoria,
  esquemaMargenes,
  esquemaReceta,
  recetaParaLaBase,
} from './esquemas';

const INSUMO = '0b8f3c2e-5d1a-4c7e-9f2b-1a2b3c4d5e6f';
const PRODUCTO = '1c9a4d3f-6e2b-4d8f-8a3c-2b3c4d5e6f70';

describe('esquemaReceta', () => {
  it('pasa a la base con numeros y la presentacion vacia como nula', () => {
    const datos = esquemaReceta.parse({
      productoId: PRODUCTO,
      presentacionId: '',
      rinde: '40',
      desperdicio: '5,5',
      renglones: [{ insumoId: INSUMO, cantidad: '1.000' }],
    });
    expect(recetaParaLaBase(datos)).toEqual({
      producto_id: PRODUCTO,
      presentacion_id: null,
      rinde: 40,
      desperdicio_porcentaje: 5.5,
      renglones: [{ insumo_id: INSUMO, cantidad: 1000 }],
    });
  });

  it('rechaza un desperdicio de mas del 100 %, un rinde en cero y una cantidad mal escrita', () => {
    const resultado = esquemaReceta.safeParse({
      productoId: PRODUCTO,
      presentacionId: '',
      rinde: '0',
      desperdicio: '120',
      renglones: [{ insumoId: INSUMO, cantidad: 'mucho' }],
    });
    const campos = resultado.error!.issues.map((error) => error.path.join('.'));
    expect(campos).toEqual(
      expect.arrayContaining(['rinde', 'desperdicio', 'renglones.0.cantidad']),
    );
  });

  it('pide al menos un insumo', () => {
    const vacia = { productoId: PRODUCTO, presentacionId: '', rinde: '1', desperdicio: '0' };
    expect(esquemaReceta.safeParse({ ...vacia, renglones: [] }).success).toBe(false);
  });
});

describe('esquemaMargenes', () => {
  it('el minimo no puede pasar al objetivo', () => {
    // Un recargo puede pasar del 100 % (pedido 222).
    expect(esquemaMargenes.safeParse({ objetivo: 186, minimo: 100 }).success).toBe(true);
    expect(esquemaMargenes.safeParse({ objetivo: 40, minimo: 50 }).success).toBe(false);
    expect(esquemaMargenes.safeParse({ objetivo: 1001, minimo: 50 }).success).toBe(false);
  });
});

describe('esquemaAgregado', () => {
  it('solo lleva el agregado: la medida es del Menu, y vacio es cero', () => {
    const vacio = esquemaAgregado.parse({ agregado: '' });
    expect(agregadoParaLaBase(vacio)).toEqual({ agregado_centavos: 0 });
    const conCaja = esquemaAgregado.parse({ agregado: '1.250,50', unidades: '12' });
    expect(agregadoParaLaBase(conCaja)).toEqual({ agregado_centavos: 125_050 });
  });

  it('rechaza un monto mal escrito', () => {
    expect(esquemaAgregado.safeParse({ agregado: 'mucho' }).success).toBe(false);
  });
});

describe('esquemaPackagingDeCategoria', () => {
  const ID = '3f0c1d2e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
  it('recibe todas las formas de una categoría juntas: un solo Guardar (pedido 135)', () => {
    const datos = { formas: [{ presentacionId: ID, agregado: '300' }] };
    expect(esquemaPackagingDeCategoria.safeParse(datos).success).toBe(true);
    expect(esquemaPackagingDeCategoria.safeParse({ formas: [] }).success).toBe(false);
    const malo = { formas: [{ presentacionId: ID, agregado: 'mucho' }] };
    expect(esquemaPackagingDeCategoria.safeParse(malo).success).toBe(false);
  });
});

describe('el desperdicio llega hasta el 100 % (Santiago, 2026-11-28)', () => {
  it('acepta 100 y rechaza 101', () => {
    const receta = (desperdicio: string) => ({
      productoId: '3f0c1d2e-4b5a-4c6d-8e7f-9a0b1c2d3e4f',
      presentacionId: '',
      rinde: '1',
      desperdicio,
      renglones: [{ insumoId: '4a1b2c3d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', cantidad: '1' }],
    });
    expect(esquemaReceta.safeParse(receta('100')).success).toBe(true);
    expect(esquemaReceta.safeParse(receta('101')).success).toBe(false);
  });
});

describe('esquemaPreparacion (pedido 221)', () => {
  const buena = {
    id: '',
    nombre: 'Crema pastelera',
    unidad: 'g',
    rinde: '1000',
    renglones: [{ insumoId: '11111111-1111-4111-8111-111111111111', cantidad: '500' }],
  };
  it('pide nombre, una unidad de medida, cuánto rinde y al menos un insumo', () => {
    expect(esquemaPreparacion.safeParse(buena).success).toBe(true);
    expect(esquemaPreparacion.safeParse({ ...buena, nombre: ' ' }).success).toBe(false);
    expect(esquemaPreparacion.safeParse({ ...buena, unidad: 'kg' }).success).toBe(false);
    expect(esquemaPreparacion.safeParse({ ...buena, rinde: '0' }).success).toBe(false);
    expect(esquemaPreparacion.safeParse({ ...buena, renglones: [] }).success).toBe(false);
  });

  it('va a la base con números', () => {
    expect(preparacionParaLaBase(esquemaPreparacion.parse({ ...buena, rinde: '1,5' }))).toEqual({
      id: null,
      nombre: 'Crema pastelera',
      unidad_de_uso: 'g',
      rinde: 1.5,
      renglones: [{ insumo_id: '11111111-1111-4111-8111-111111111111', cantidad: 500 }],
    });
  });
});
