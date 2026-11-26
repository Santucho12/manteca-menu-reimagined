import { describe, expect, it } from 'vitest';
import { avisosDeInicio } from './avisos';
import { avisosDeProveedores, numeroDeProveedores } from './avisosDeProveedores';
import type { CasosDeProveedores } from './casosDeProveedores';
import { seccionDelAviso } from './colorDelAviso';
import { gruposDeAvisos } from './gruposDeAvisos';

const casos = (cambios: Partial<CasosDeProveedores>): CasosDeProveedores => ({
  dobles: [],
  deudas: [],
  faltantes: [],
  raros: [],
  sinDetalle: [],
  ...cambios,
});
const uno = (cambios: Partial<CasosDeProveedores>) => avisosDeProveedores(casos(cambios))[0]!;
const molino = { proveedorId: 'm', proveedor: 'Molino' };
const doble = { ...molino, id: 'g2', montoCentavos: 4_500_000, diasEntre: 1 };
const deuda = { ...molino, montoCentavos: 8_000_000, dias: 6 };
const falto = { ...molino, compraId: 'c1', faltaron: ['2 × Azúcar (Bolsa)'] };
const raro = { ...molino, id: 'g9', montoCentavos: 90_000_000, habitual: 20_000_000 };
const sin = { ...molino, cuantos: 3, ids: ['a', 'b', 'c'] };

describe('avisos de proveedores', () => {
  it('sin nada que atender no hay avisos', () => {
    expect(avisosDeProveedores(casos({}))).toEqual([]);
    expect(avisosDeProveedores()).toEqual([]);
  });

  it('un posible duplicado lleva al gasto mas nuevo', () => {
    expect(uno({ dobles: [doble] })).toMatchObject({
      texto: 'Hay dos pagos de $45.000,00 a Molino con 1 día de diferencia.',
      detalle: 'Revisá que no esté cargado dos veces.',
      enlace: '/admin/gastos/g2',
    });
    expect(uno({ dobles: [{ ...doble, diasEntre: 0 }] }).texto).toBe(
      'Hay dos pagos de $45.000,00 a Molino el mismo día.',
    );
    expect(uno({ dobles: [doble, { ...doble, id: 'g3' }] })).toMatchObject({
      texto: '2 pagos a proveedores parecen cargados dos veces.',
      enlace: '/admin/gastos',
    });
  });

  it('una deuda vencida lleva a la ficha; varias, a Proveedores con el total', () => {
    expect(uno({ deudas: [deuda] })).toMatchObject({
      texto: 'A Molino le debés $80.000,00, vencido hace 6 días.',
      enlace: '/admin/proveedores/m',
    });
    expect(uno({ deudas: [{ ...deuda, dias: 1 }] }).texto).toContain('vencido hace 1 día.');
    const otra = { ...deuda, proveedorId: 'x', proveedor: 'Lácteos' };
    expect(uno({ deudas: [deuda, otra] })).toMatchObject({
      texto: 'A 2 proveedores les debés pagos vencidos: $160.000,00.',
      detalle: 'Molino ($80.000,00) · Lácteos ($80.000,00).',
      enlace: '/admin/proveedores',
    });
  });

  it('lo que llego de menos lleva a lo que vino', () => {
    expect(uno({ faltantes: [falto] })).toMatchObject({
      texto: 'Del pedido a Molino faltaron 2 × Azúcar (Bolsa).',
      enlace: '/admin/gastos/compra/c1',
    });
    expect(uno({ faltantes: [falto, { ...falto, compraId: 'c2' }] })).toMatchObject({
      texto: '2 pedidos llegaron incompletos.',
      enlace: '/admin/proveedores',
    });
  });

  it('un pago fuera de lo normal dice cuantas veces y lo habitual', () => {
    expect(uno({ raros: [raro] })).toMatchObject({
      texto: 'Le pagaste $900.000,00 a Molino, 4 veces lo habitual.',
      detalle: 'Lo habitual son $200.000,00. Revisá que no sea un error de carga.',
      enlace: '/admin/gastos/g9',
    });
    expect(uno({ raros: [raro, raro] }).texto).toBe(
      '2 pagos a proveedores están muy por encima de lo habitual.',
    );
  });

  it('las compras sin detalle: un gasto lleva a el; varios, a la ficha o a Gastos', () => {
    expect(uno({ sinDetalle: [sin] })).toMatchObject({
      texto: 'Tenés 3 pagos de mercadería a Molino sin cargar lo que vino.',
      detalle: 'Sus precios no se actualizaron.',
      enlace: '/admin/proveedores/m',
    });
    expect(uno({ sinDetalle: [{ ...sin, cuantos: 1, ids: ['a'] }] })).toMatchObject({
      texto: 'Tenés 1 pago de mercadería a Molino sin cargar lo que vino.',
      enlace: '/admin/gastos/a',
    });
    expect(uno({ sinDetalle: [sin, { ...sin, proveedorId: 'x' }] })).toMatchObject({
      texto: '6 pagos de mercadería no tienen cargado lo que vino.',
      enlace: '/admin/gastos?tipo=mercaderia',
    });
  });

  it('todos suman en Proveedores, aunque lleven a Gastos', () => {
    const todo = casos({ dobles: [doble], deudas: [deuda], sinDetalle: [sin] });
    const avisos = avisosDeProveedores(todo);
    expect(avisos.map((a) => [a.seccion, a.cantidad])).toEqual([
      ['proveedores', 1],
      ['proveedores', 1],
      ['proveedores', 3],
    ]);
    expect(numeroDeProveedores(todo)).toBe(5);
    expect(avisos.map(seccionDelAviso)).toEqual(['proveedores', 'proveedores', 'proveedores']);
    expect(gruposDeAvisos(avisos).map((g) => g.titulo)).toEqual(['Proveedores']);
  });

  it('van en Inicio', () => {
    const vacio = { cantidad: 0, desde: null };
    const avisos = avisosDeInicio({
      conDiferencia: vacio,
      ayerSinCierre: null,
      pendientes: 0,
      sinClasificar: { ...vacio, categoriaId: null },
      proveedores: casos({ faltantes: [falto] }),
    });
    expect(avisos.map((a) => a.enlace)).toEqual(['/admin/gastos/compra/c1']);
  });
});
