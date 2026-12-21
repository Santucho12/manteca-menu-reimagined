import { describe, expect, it } from 'vitest';
import { avisosDeInicio } from './avisos';
import { avisosDeProveedores } from './avisosDeProveedores';
import type { CasosDeProveedores } from './casosDeProveedores';
import { seccionDelAviso } from './colorDelAviso';
import { gruposDeAvisos } from './gruposDeAvisos';
import { AYUDAS } from '../panel/ayudas';

const casos = (cambios: Partial<CasosDeProveedores>): CasosDeProveedores => ({
  dobles: [],
  deudas: [],
  faltantes: [],
  raros: [],
  sinDetalle: [],
  teDeben: [],
  ...cambios,
});
const uno = (cambios: Partial<CasosDeProveedores>) => avisosDeProveedores(casos(cambios))[0]!;
const molino = { proveedorId: 'm', proveedor: 'Molino' };
const doble = { ...molino, id: 'g2', montoCentavos: 4_500_000, diasEntre: 1, fecha: '2026-11-26' };
const deuda = { ...molino, montoCentavos: 8_000_000, dias: 6 };
const falto = { ...molino, compraId: 'c1', faltaron: ['2 × Azúcar (Bolsa)'] };
const raro = {
  ...molino,
  id: 'g9',
  montoCentavos: 90_000_000,
  habitual: 20_000_000,
  fecha: '2026-11-26',
};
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
      // Al mes de esos pagos: Gastos abre en el de hoy (pedido 243).
      enlace: '/admin/gastos?mes=2026-11',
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
      enlace: '/admin/compras/c1',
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

  // Desde el pedido 199 Gastos no carga mercadería: la de la caja queda sin detalle, y no avisa.
  it('las compras sin detalle ya no avisan', () => {
    expect(avisosDeProveedores(casos({ sinDetalle: [sin] }))).toEqual([]);
  });

  it('todos suman en Proveedores, aunque lleven a Gastos', () => {
    const todo = casos({ dobles: [doble], deudas: [deuda] });
    const avisos = avisosDeProveedores(todo);
    expect(avisos.map((a) => [a.seccion, a.cantidad])).toEqual([
      ['proveedores', 1],
      ['proveedores', 1],
    ]);
    expect(avisos.map(seccionDelAviso)).toEqual(['proveedores', 'proveedores']);
    expect(gruposDeAvisos(avisos).map((g) => g.titulo)).toEqual(['Proveedores']);
  });

  it('van en Inicio', () => {
    const vacio = { cantidad: 0, desde: null };
    const avisos = avisosDeInicio({
      conDiferencia: vacio,
      sinCierre: null,
      pendientes: 0,
      sinClasificar: { ...vacio, categoriaId: null },
      proveedores: casos({ faltantes: [falto] }),
    });
    expect(avisos.map((a) => a.enlace)).toEqual(['/admin/compras/c1']);
  });
});

// Pedidos 197 y 241: el saldo a favor de las notas de crédito queda en Inicio, para no olvidarlo.
describe('el saldo a favor con un proveedor', () => {
  const aFavor = { ...molino, centavos: 3_600_000 };

  it('lleva a su ficha', () => {
    expect(uno({ teDeben: [aFavor] })).toMatchObject({
      texto: 'Tenés $36.000,00 a favor con Molino.',
      enlace: '/admin/proveedores/m',
      accion: 'Ver el proveedor',
      seccion: 'proveedores',
      cantidad: 1,
    });
  });

  it('con varios, una sola línea que lleva a las notas de crédito', () => {
    const otra = { proveedorId: 'g', proveedor: 'Granja', centavos: 400_000 };
    expect(uno({ teDeben: [aFavor, otra] })).toMatchObject({
      texto: 'Tenés $40.000,00 a favor con 2 proveedores.',
      enlace: '/admin/proveedores/notas-de-credito',
      cantidad: 2,
    });
  });

  it('el «Cómo funciona» de Inicio lo cuenta', () => {
    const puntos = AYUDAS.inicio.temas.flatMap((tema) => tema.puntos).join(' ');
    expect(puntos).toContain('el saldo a favor que tenés con un proveedor');
  });
});
