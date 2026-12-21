import { describe, expect, it } from 'vitest';
import { avisosDeInicio, type DatosDeAvisos } from './avisos';

const NADA: DatosDeAvisos = {
  conDiferencia: { cantidad: 0, desde: null },
  sinCierre: null,
  pendientes: 0,
  sinClasificar: { cantidad: 0, desde: null, categoriaId: 'sc' },
};

const pagos = (vencidos: number, estaSemana: number, unico: string | null = null) => ({
  vencidos,
  estaSemana,
  unico,
});
const textosDe = (datos: Partial<DatosDeAvisos>) =>
  avisosDeInicio({ ...NADA, ...datos }).map((aviso) => aviso.texto);

describe('avisosDeInicio', () => {
  it('avisa los productos debajo del margen minimo y lleva a Costos con ese filtro', () => {
    expect(avisosDeInicio({ ...NADA, debajoDelMinimo: ['Alfajor', 'Budín', 'Chipa'] })).toEqual([
      {
        texto: '3 productos están debajo del recargo mínimo.',
        enlace: '/admin/costos?filtro=debajo',
        detalle: 'Alfajor · Budín y 1 más. Revisá su precio o su receta.',
        accion: 'Ver costos',
        seccion: 'costos',
        cantidad: 3,
      },
    ]);
    expect(textosDe({ debajoDelMinimo: ['Alfajor'] })).toEqual([
      '1 producto está debajo del recargo mínimo.',
    ]);
    expect(textosDe({ debajoDelMinimo: [] })).toEqual([]);
  });

  it('sin nada pendiente no hay avisos', () => {
    expect(avisosDeInicio(NADA)).toEqual([]);
  });

  it('arma cada aviso con su enlace, en orden', () => {
    expect(
      avisosDeInicio({
        conDiferencia: { cantidad: 2, desde: '2026-09-20' },
        sinCierre: { ayer: '2026-10-11', turnos: [{ fecha: '2026-10-11', turno: 2 }] },
        pendientes: 1,
        sinClasificar: { cantidad: 3, desde: '2026-08-02', categoriaId: 'sc' },
      }),
    ).toMatchObject([
      {
        texto: 'Hay 2 cierres con diferencia en los últimos 7 días.',
        enlace: '/admin/caja/control?estado=con_diferencia&desde=2026-09-20',
      },
      {
        texto: 'Ayer quedó sin cargar el cierre de la noche.',
        enlace: '/admin/caja/control?desde=2026-10-11&hasta=2026-10-11',
      },
      { texto: 'Hay 1 persona esperando un rol.', enlace: '/admin/usuarios?estado=pendientes' },
      // Gastos muestra arriba de todo los que esperan categoría, de cualquier mes.
      { texto: 'Hay 3 gastos sin clasificar.', enlace: '/admin/gastos' },
    ]);
  });

  it('avisa los pagos que vencen esta semana, al final', () => {
    expect(avisosDeInicio({ ...NADA, pagos: pagos(0, 2) })).toEqual([
      {
        texto: 'Esta semana vencen 2 pagos.',
        enlace: '/admin/gastos',
        detalle: 'Están en Próximos pagos, en Gastos.',
        accion: 'Ver pagos',
        seccion: 'gastos',
        cantidad: 2,
      },
    ]);
    expect(textosDe({ pagos: pagos(0, 1, 'x') })).toEqual(['Esta semana vence 1 pago.']);
  });

  it('avisa lo vencido, solo o junto con lo de la semana, en un solo aviso', () => {
    expect(textosDe({ pagos: pagos(1, 0, 'x') })).toEqual(['Tenés 1 pago vencido.']);
    expect(textosDe({ pagos: pagos(2, 0) })).toEqual(['Tenés 2 pagos vencidos.']);
    expect(textosDe({ pagos: pagos(2, 1) })).toEqual([
      'Tenés 2 pagos vencidos y 1 que vence esta semana.',
    ]);
    expect(textosDe({ pagos: pagos(1, 3) })).toEqual([
      'Tenés 1 pago vencido y 3 que vencen esta semana.',
    ]);
  });

  it('si es uno solo, el aviso lleva a Gastos con ese pago para pagarlo', () => {
    const [aviso] = avisosDeInicio({ ...NADA, pagos: pagos(0, 1, 'fijo-1|2026-10-30') });
    expect(aviso!.enlace).toBe('/admin/gastos?pagar=fijo-1%7C2026-10-30');
  });

  it('en singular cuando es uno', () => {
    const avisos = avisosDeInicio({
      ...NADA,
      conDiferencia: { cantidad: 1, desde: '2026-10-01' },
      sinClasificar: { cantidad: 1, desde: '2026-10-01', categoriaId: 'sc' },
    });
    expect(avisos.map((a) => a.texto)).toEqual([
      'Hay 1 cierre con diferencia en los últimos 7 días.',
      'Hay 1 gasto sin clasificar.',
    ]);
  });

  it('cada aviso trae un detalle que lo explica, con el día más viejo cuando lo hay', () => {
    const detalles = avisosDeInicio({
      ...NADA,
      conDiferencia: { cantidad: 2, desde: '2026-09-20' },
      pendientes: 1,
      sinClasificar: { cantidad: 3, desde: '2026-08-02', categoriaId: 'sc' },
    }).map((a) => a.detalle);
    expect(detalles).toEqual([
      'El más viejo es del 20/09.',
      'Asignale un rol para que pueda entrar.',
      'El más viejo es del 02/08.',
    ]);
  });

  it('cada aviso nombra la acción que lo resuelve', () => {
    const acciones = avisosDeInicio({
      ...NADA,
      conDiferencia: { cantidad: 1, desde: '2026-10-01' },
      pendientes: 1,
      sinClasificar: { cantidad: 1, desde: '2026-10-01', categoriaId: 'sc' },
      pagos: pagos(1, 0),
      debajoDelMinimo: ['Alfajor'],
      editadasHoy: 1,
    }).map((a) => a.accion);
    expect(acciones).toEqual([
      'Revisar cierre',
      'Asignar rol',
      'Clasificar',
      'Ver pagos',
      'Ver costos',
      'Ver ventas',
    ]);
  });
});

describe('avisos de Caja: diferencia grande y fondo distinto', () => {
  const grande = { cantidad: 2, desde: '2026-11-18', umbralCentavos: 2_000_000 };

  it('avisa los cierres con una diferencia grande y dice desde cuánto es grande', () => {
    const avisos = avisosDeInicio({ ...NADA, diferenciaGrande: grande });
    expect(avisos).toEqual([
      {
        texto: 'Hay 2 cierres con una diferencia grande (de $20.000 o más).',
        enlace: '/admin/caja/control?estado=con_diferencia&desde=2026-11-18',
        detalle: 'El más viejo es del 18/11.',
        accion: 'Revisar cierre',
      },
    ]);
    expect(textosDe({ diferenciaGrande: { ...grande, cantidad: 1 } })).toEqual([
      'Hay 1 cierre con una diferencia grande (de $20.000 o más).',
    ]);
    expect(textosDe({ diferenciaGrande: { ...grande, cantidad: 0 } })).toEqual([]);
  });

  it('avisa los cierres que arrancaron con otro fondo y suma a Caja en el menú', () => {
    const [aviso] = avisosDeInicio({
      ...NADA,
      fondoDistinto: { cantidad: 1, desde: '2026-11-19', detalle: 'El 19/11, de Ian: x.' },
    });
    expect(aviso).toEqual({
      texto: 'Hay 1 cierre que arrancó con otro fondo del que quedó.',
      enlace: '/admin/caja/control?desde=2026-11-19',
      detalle: 'El 19/11, de Ian: x.',
      accion: 'Revisar cierre',
      seccion: 'caja',
      cantidad: 1,
    });
    expect(textosDe({ fondoDistinto: { cantidad: 3, desde: '2026-11-19' } })).toEqual([
      'Hay 3 cierres que arrancaron con otro fondo del que quedó.',
    ]);
  });
});

// Pedido 243: hasta acá solo se miraba el día de ayer; uno más viejo dejaba de avisarse.
describe('los turnos viejos sin cierre', () => {
  const con = (...turnos: { fecha: string; turno: 1 | 2 }[]) =>
    avisosDeInicio({ ...NADA, sinCierre: { ayer: '2026-12-20', turnos } });

  it('uno solo dice cuál y lleva a ese día', () => {
    expect(con({ fecha: '2026-12-12', turno: 2 })).toMatchObject([
      {
        texto: 'Quedó sin cargar el cierre de la noche del 12/12.',
        enlace: '/admin/caja/control?desde=2026-12-12&hasta=2026-12-12',
        accion: 'Cargar cierre',
        seccion: 'caja',
        cantidad: 1,
      },
    ]);
  });

  it('varios dicen cuántos y cuáles, y llevan del más viejo al más nuevo', () => {
    expect(
      con(
        { fecha: '2026-12-10', turno: 1 },
        { fecha: '2026-12-10', turno: 2 },
        { fecha: '2026-12-12', turno: 2 },
        { fecha: '2026-12-20', turno: 1 },
      ),
    ).toMatchObject([
      {
        texto: 'Hay 4 turnos sin cierre.',
        detalle: '10/12 (mediodía) · 10/12 (noche) y 2 más.',
        enlace: '/admin/caja/control?desde=2026-12-10&hasta=2026-12-20',
        cantidad: 4,
      },
    ]);
  });
});
