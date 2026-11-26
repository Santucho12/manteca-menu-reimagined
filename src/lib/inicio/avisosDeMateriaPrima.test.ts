import { describe, expect, it } from 'vitest';
import { avisosDeInicio } from './avisos';
import { avisosDeMateriaPrima, numerosDeMateriaPrima } from './avisosDeMateriaPrima';
import type { CasosDeMateriaPrima } from './casosDeMateriaPrima';
import { gruposDeAvisos } from './gruposDeAvisos';

const casos = (cambios: Partial<CasosDeMateriaPrima>): CasosDeMateriaPrima => ({
  sinPrecio: [],
  subas: [],
  desactivados: [],
  diferencias: [],
  atrasados: [],
  ...cambios,
});
const uno = (cambios: Partial<CasosDeMateriaPrima>) => avisosDeMateriaPrima(casos(cambios))[0]!;
const insumo = (id: string, nombre: string) => ({ id, nombre, activo: true });
const harina = insumo('h', 'Harina 000');
const pedido = (proveedorId: string, proveedor: string, dias: number) => ({
  proveedorId,
  proveedor,
  dia: '2026-11-20',
  dias,
});

describe('avisos de materia prima', () => {
  it('sin nada que atender no hay avisos', () => {
    expect(avisosDeMateriaPrima(casos({}))).toEqual([]);
    expect(avisosDeMateriaPrima()).toEqual([]);
  });

  it('un insumo sin precio se nombra y lleva a su ficha', () => {
    expect(uno({ sinPrecio: [harina] })).toMatchObject({
      texto: 'Harina 000 está en tus recetas y no tiene precio.',
      enlace: '/admin/materia-prima/h',
      accion: 'Ver insumo',
    });
  });

  it('varios sin precio llevan al filtro, con los nombres debajo', () => {
    const sinPrecio = ['Azúcar', 'Cacao', 'Huevos', 'Leche'].map((n) => insumo(n, n));
    expect(uno({ sinPrecio })).toMatchObject({
      texto: '4 insumos de tus recetas no tienen precio.',
      enlace: '/admin/materia-prima?sin_precio=1',
      detalle: 'Azúcar · Cacao y 2 más. Los productos que los usan no tienen costo.',
    });
  });

  it('una suba, y varias', () => {
    const suba = { id: 'h', nombre: 'Harina 000', porcentaje: 28 };
    expect(uno({ subas: [suba] })).toMatchObject({
      texto: 'Harina 000 subió 28 % en la última compra.',
      enlace: '/admin/materia-prima/h',
    });
    const otra = { id: 'm', nombre: 'Manteca', porcentaje: 22 };
    expect(uno({ subas: [suba, otra] })).toMatchObject({
      texto: '2 insumos subieron 20 % o más en su última compra.',
      enlace: '/admin/materia-prima',
      detalle: 'Harina 000 (28 %) · Manteca (22 %).',
    });
  });

  it('un desactivado que sigue en recetas, y varios', () => {
    const manteca = { id: 'm', nombre: 'Manteca', recetas: 1 };
    expect(uno({ desactivados: [manteca] })).toMatchObject({
      texto: 'Manteca está desactivado y sigue en 1 receta.',
      enlace: '/admin/materia-prima/m',
    });
    const crema = { id: 'c', nombre: 'Crema', recetas: 4 };
    expect(uno({ desactivados: [manteca, crema] })).toMatchObject({
      texto: '2 insumos desactivados siguen en recetas.',
      enlace: '/admin/materia-prima?desactivados=1',
      detalle: 'Manteca (1 receta) · Crema (4 recetas).',
    });
  });

  it('una diferencia entre proveedores, y varias', () => {
    const una = { id: 'h', nombre: 'Harina 000', caro: 'Molino A', barato: 'Molino B' };
    const diferencia = { ...una, porcentaje: 32 };
    expect(uno({ diferencias: [diferencia] })).toMatchObject({
      texto: 'Harina 000 te sale 32 % más con Molino A que con Molino B.',
      enlace: '/admin/materia-prima/h',
    });
    expect(uno({ diferencias: [diferencia, { ...diferencia, id: 'x' }] })).toMatchObject({
      texto: '2 insumos tienen 25 % o más de diferencia entre proveedores.',
      enlace: '/admin/materia-prima',
    });
  });

  it('un pedido atrasado lleva a su proveedor', () => {
    expect(uno({ atrasados: [pedido('a', 'Molino A', 5)] })).toMatchObject({
      texto: 'El pedido a Molino A lleva 5 días sin recibir.',
      enlace: '/admin/proveedores/a',
      accion: 'Ver el pedido',
    });
  });

  it('varios pedidos: al proveedor si es uno solo; si no, a Proveedores', () => {
    const delMismo = [pedido('a', 'Molino A', 5), pedido('a', 'Molino A', 5)];
    expect(uno({ atrasados: delMismo }).enlace).toBe('/admin/proveedores/a');
    const deDos = [pedido('a', 'Molino A', 5), pedido('b', 'Molino B', 5)];
    expect(uno({ atrasados: deDos })).toMatchObject({
      texto: '2 pedidos llevan 1 semana o más sin recibir.',
      enlace: '/admin/proveedores',
      detalle: 'Molino A (5 días) · Molino B (5 días).',
    });
  });

  it('cada uno suma sus casos al numero de su seccion en la barra lateral', () => {
    const diferencia = { id: 'h', nombre: 'Harina', caro: 'A', barato: 'B', porcentaje: 30 };
    const todos = avisosDeMateriaPrima(
      casos({
        sinPrecio: [harina],
        diferencias: [diferencia, { ...diferencia, id: 'x' }, { ...diferencia, id: 'y' }],
        atrasados: [pedido('a', 'Molino A', 6), pedido('b', 'Molino B', 5)],
      }),
    );
    expect(todos.map((a) => [a.seccion, a.cantidad])).toEqual([
      ['materia-prima', 1],
      ['materia-prima', 3],
      ['proveedores', 2],
    ]);
  });

  it('numerosDeMateriaPrima suma lo de cada seccion', () => {
    const lo = casos({ sinPrecio: [harina], atrasados: [pedido('a', 'Molino A', 6)] });
    expect(numerosDeMateriaPrima(lo)).toEqual({ 'materia-prima': 1, proveedores: 1 });
    expect(numerosDeMateriaPrima(casos({}))).toEqual({ 'materia-prima': 0, proveedores: 0 });
  });

  it('el de Costos suma los productos debajo del margen', () => {
    const vacio = { cantidad: 0, desde: null };
    const [aviso] = avisosDeInicio({
      conDiferencia: vacio,
      ayerSinCierre: null,
      pendientes: 0,
      sinClasificar: { ...vacio, categoriaId: null },
      debajoDelMinimo: 2,
    });
    expect(aviso).toMatchObject({ seccion: 'costos', cantidad: 2 });
  });

  it('en Inicio van al final, en sus grupos', () => {
    const vacio = { cantidad: 0, desde: null };
    const avisos = avisosDeInicio({
      conDiferencia: vacio,
      ayerSinCierre: null,
      pendientes: 0,
      sinClasificar: { ...vacio, categoriaId: null },
      debajoDelMinimo: 1,
      materiaPrima: casos({ sinPrecio: [harina], atrasados: [pedido('a', 'Molino A', 5)] }),
    });
    expect(avisos.map((a) => a.enlace)).toEqual([
      '/admin/costos?filtro=debajo',
      '/admin/materia-prima/h',
      '/admin/proveedores/a',
    ]);
    expect(gruposDeAvisos(avisos).map((g) => g.titulo)).toEqual([
      'Costos',
      'Materia prima',
      'Proveedores',
    ]);
  });
});
