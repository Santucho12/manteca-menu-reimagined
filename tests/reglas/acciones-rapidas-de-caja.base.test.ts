import { afterAll, describe, expect, it, type TestContext } from 'vitest';
import type { Json } from '../../src/lib/supabase/tipos';
import {
  borrarAnotados,
  borrarCierres,
  datosDeCierre,
  diaLibre,
  diaSiguiente,
} from '../cierres-de-prueba';
import { clienteSecretoDePruebas } from '../clientes';
import { idDeCuentaDePrueba } from '../consultas-de-prueba';
import type { RolDePrueba } from '../cuentas';
import { idDeCategoria } from '../gastos-de-prueba';
import { idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';

// Acciones rápidas de la caja (Santiago, 2026-11-21, pedido 105): lo que sale o entra de la caja se
// anota en el momento y viene cargado en el cierre del turno. Los mismos casos se probaron con SQL,
// con rol de admin y de caja, en una transacción que se deshace; este archivo no se corrió porque
// Santiago pidió no correr los tests de base (2026-11-19).

const cierres: string[] = [];
const movimientos: string[] = [];
const gastos: string[] = [];
afterAll(async () => {
  await borrarCierres(cierres);
  await borrarAnotados(movimientos, gastos);
});

const secreto = () => clienteSecretoDePruebas();

// Lo anotado en un turno de un dia viejo, escrito sin la funcion (que anota en el turno de ahora).
async function anotado(fecha: string, tipo: 'retiro' | 'ingreso', monto: number, detalle: string) {
  const { data, error } = await secreto()
    .from('movimientos_de_caja')
    .insert({
      local_id: await idDelLocalPrincipal(secreto()),
      fecha,
      turno: 1,
      tipo,
      monto_centavos: monto,
      detalle,
      creado_por: await idDeCuentaDePrueba('caja'),
    })
    .select('id')
    .single();
  if (error) throw new Error(`No pude sembrar lo anotado: ${error.message}`);
  movimientos.push(data.id);
  return data.id;
}

async function gastoAnotado(fecha: string, monto: number, descripcion: string, categoria: string) {
  const { data, error } = await secreto()
    .from('gastos')
    .insert({
      local_id: await idDelLocalPrincipal(secreto()),
      fecha,
      turno: 1,
      categoria_id: categoria,
      monto_centavos: monto,
      descripcion,
      medio_de_pago: 'efectivo_caja',
      anotado_en_el_turno: true,
      creado_por: await idDeCuentaDePrueba('caja'),
    })
    .select('id')
    .single();
  if (error) throw new Error(`No pude sembrar el gasto anotado: ${error.message}`);
  gastos.push(data.id);
  return data.id;
}

async function guardar(rol: RolDePrueba, datos: Json) {
  const respuesta = await (await clienteComo(rol)).rpc('cierres_guardar', { datos });
  if (respuesta.data) cierres.push(respuesta.data);
  return respuesta;
}

const anulado = async (tabla: 'movimientos_de_caja' | 'gastos', id: string) =>
  (await secreto().from(tabla).select('anulado, motivo_anulacion').eq('id', id).single()).data;

async function renglones(tabla: 'retiros_de_caja' | 'ingresos_de_caja', cierre: string) {
  const { data } = await secreto()
    .from(tabla)
    .select('monto_centavos, movimiento_id')
    .eq('cierre_id', cierre);
  return data ?? [];
}

// Anotar usa el turno de ahora: si la caja de hoy ya cerró, esos casos no se pueden probar.
async function conLaCajaAbierta(ctx: TestContext) {
  const caja = await clienteComo('caja');
  const { data } = await caja.rpc('caja_estado_del_turno', { momento: new Date().toISOString() });
  if (data?.[0]?.motivo === 'cerrada') ctx.skip();
  return caja;
}

describe('anotar en el turno de ahora', () => {
  it('el retiro queda en la caja y el gasto va a Gastos, con su categoría y su turno', async (ctx) => {
    const caja = await conLaCajaAbierta(ctx);
    const categoria = await idDeCategoria('Alquiler');
    const retiro = await caja.rpc('caja_anotar_movimiento', {
      datos: { tipo: 'retiro', monto_centavos: 5000, detalle: 'Santiago' },
    });
    const gasto = await caja.rpc('caja_anotar_movimiento', {
      datos: { tipo: 'gasto', monto_centavos: 3000, detalle: 'Hielo', categoria_id: categoria },
    });
    expect([retiro.error, gasto.error]).toEqual([null, null]);
    movimientos.push(retiro.data!);
    gastos.push(gasto.data!);
    const fila = await secreto().from('gastos').select('*').eq('id', gasto.data!).single();
    expect(fila.data).toMatchObject({
      medio_de_pago: 'efectivo_caja',
      anotado_en_el_turno: true,
      cierre_id: null,
      categoria_id: categoria,
    });
    expect(fila.data?.turno).not.toBeNull();
    const { data } = await caja.rpc('caja_movimientos_del_turno');
    expect((data ?? []).map((m) => m.id)).toEqual(
      expect.arrayContaining([retiro.data, gasto.data]),
    );
  });

  it('un gasto pide una categoría elegible: ni sin categoría, ni Sin clasificar, ni de otro local', async (ctx) => {
    const caja = await conLaCajaAbierta(ctx);
    const malas = [
      null,
      await idDeCategoria('Sin clasificar'),
      await idDeCategoria('Alquiler', true),
    ];
    for (const categoria of malas) {
      const { error } = await caja.rpc('caja_anotar_movimiento', {
        datos: { tipo: 'gasto', monto_centavos: 1000, detalle: 'x', categoria_id: categoria },
      });
      expect(error?.code).toBe('PG201');
    }
  });

  it('el monto va mayor que cero y el tipo es uno de los tres', async (ctx) => {
    const caja = await conLaCajaAbierta(ctx);
    for (const datos of [
      { tipo: 'retiro', monto_centavos: 0, detalle: 'x' },
      { tipo: 'venta', monto_centavos: 100, detalle: 'x' },
    ]) {
      expect((await caja.rpc('caja_anotar_movimiento', { datos })).error).not.toBeNull();
    }
  });

  it('anula quien lo anotó o el admin, con motivo, y no se anula dos veces', async (ctx) => {
    const caja = await conLaCajaAbierta(ctx);
    const admin = await clienteComo('admin');
    const { data: id } = await admin.rpc('caja_anotar_movimiento', {
      datos: { tipo: 'ingreso', monto_centavos: 2000, detalle: 'Cambio' },
    });
    movimientos.push(id!);
    const ajeno = await caja.rpc('caja_anular_movimiento', { el_id: id!, el_motivo: 'No va' });
    expect(ajeno.error?.code).toBe('42501');
    const sinMotivo = await admin.rpc('caja_anular_movimiento', { el_id: id!, el_motivo: ' ' });
    expect(sinMotivo.error?.code).toBe('PG205');
    expect(
      (await admin.rpc('caja_anular_movimiento', { el_id: id!, el_motivo: 'Dos veces' })).error,
    ).toBeNull();
    expect(await anulado('movimientos_de_caja', id!)).toMatchObject({ anulado: true });
    const otra = await admin.rpc('caja_anular_movimiento', { el_id: id!, el_motivo: 'Otra vez' });
    expect(otra.error?.code).toBe('PC320');
  });
});

describe('guardar el cierre con lo anotado', () => {
  it('trae lo anotado, corrige el gasto, saca lo que no va y suma lo que llegó tarde', async () => {
    const fecha = diaLibre();
    const [alquiler, servicios] = [
      await idDeCategoria('Alquiler'),
      await idDeCategoria('Servicios'),
    ];
    const r1 = await anotado(fecha, 'retiro', 500000, 'Santiago');
    const r2 = await anotado(fecha, 'retiro', 100000, 'Juan');
    const i1 = await anotado(fecha, 'ingreso', 200000, 'Cambio');
    const g1 = await gastoAnotado(fecha, 300000, 'Hielo', alquiler);
    const g2 = await gastoAnotado(fecha, 80000, 'Bolsas', servicios);
    const tarde = await anotado(fecha, 'retiro', 70000, 'Tarde');
    const { data: id, error } = await guardar(
      'caja',
      datosDeCierre(fecha, {
        turno: 1,
        retiros: [{ monto_centavos: 500000, quien: 'Santiago', movimiento_id: r1 }],
        ingresos: [{ monto_centavos: 200000, detalle: 'Cambio', movimiento_id: i1 }],
        gastos: [
          { monto_centavos: 350000, descripcion: 'Hielo', categoria_id: alquiler, gasto_id: g1 },
          { monto_centavos: 40000, descripcion: 'Nuevo', categoria_id: servicios, gasto_id: null },
        ],
        vistos: [r1, r2, i1, g1, g2],
      }),
    );
    expect(error).toBeNull();
    expect((await renglones('retiros_de_caja', id!)).map((r) => r.movimiento_id).sort()).toEqual(
      [r1, tarde].sort(),
    );
    expect(await renglones('ingresos_de_caja', id!)).toHaveLength(1);
    expect(await anulado('movimientos_de_caja', r2)).toMatchObject({ anulado: true });
    expect(await anulado('gastos', g2)).toMatchObject({ anulado: true });
    const delCierre = (await secreto().from('gastos').select('*').eq('cierre_id', id!)).data ?? [];
    expect(delCierre.map((g) => g.monto_centavos).sort()).toEqual([350000, 40000]);
    expect(delCierre.every((g) => g.turno === 1 && g.medio_de_pago === 'efectivo_caja')).toBe(true);
  });

  it('el resultado suma lo que entró a la caja y todo lo que salió', async () => {
    const fecha = diaLibre();
    const r1 = await anotado(fecha, 'retiro', 500000, 'Santiago');
    const i1 = await anotado(fecha, 'ingreso', 200000, 'Cambio');
    const { data: id } = await guardar('caja', datosDeCierre(fecha, { turno: 1, vistos: [] }));
    const { data } = await (
      await clienteComo('admin')
    ).rpc('cierres_con_resultado', {
      desde: fecha,
      hasta: fecha,
    });
    const fila = data?.find((c) => c.id === id);
    expect(fila).toMatchObject({ retiros_centavos: 500000 + 500000, ingresos_centavos: 200000 });
    expect(await renglones('retiros_de_caja', id!)).toEqual(
      expect.arrayContaining([expect.objectContaining({ movimiento_id: r1 })]),
    );
    expect(await renglones('ingresos_de_caja', id!)).toEqual([
      { monto_centavos: 200000, movimiento_id: i1 },
    ]);
  });

  it('un renglón que dice venir de lo anotado tiene que ser de ese turno: si no, se rechaza (PC319)', async () => {
    const fecha = diaLibre();
    const deOtroDia = await anotado(diaSiguiente(fecha), 'retiro', 1000, 'Otro día');
    const { error } = await guardar(
      'caja',
      datosDeCierre(fecha, {
        turno: 1,
        retiros: [{ monto_centavos: 1000, quien: 'x', movimiento_id: deOtroDia }],
      }),
    );
    expect(error?.code).toBe('PC319');
  });

  it('caja no puede tomar un gasto que no es de este turno ni cambiarle el monto (PC319)', async () => {
    const fecha = diaLibre();
    const categoria = await idDeCategoria('Alquiler');
    const ajeno = await gastoAnotado(diaSiguiente(fecha), 12345, 'Otro día', categoria);
    const { error } = await guardar(
      'caja',
      datosDeCierre(fecha, {
        turno: 1,
        gastos: [{ monto_centavos: 1, descripcion: 'x', categoria_id: categoria, gasto_id: ajeno }],
      }),
    );
    expect(error?.code).toBe('PC319');
    const { data } = await secreto()
      .from('gastos')
      .select('monto_centavos')
      .eq('id', ajeno)
      .single();
    expect(data?.monto_centavos).toBe(12345);
  });

  it('la categoría que se elige tiene que estar disponible; sin elegir, queda Sin clasificar', async () => {
    const sistema = await idDeCategoria('Sin clasificar');
    const mala = await guardar(
      'caja',
      datosDeCierre(diaLibre(), {
        gastos: [{ monto_centavos: 1, descripcion: 'x', categoria_id: sistema }],
      }),
    );
    expect(mala.error?.code).toBe('PG201');
    const sin = await guardar('caja', datosDeCierre(diaLibre()));
    const gasto = (await secreto().from('gastos').select('categoria_id').eq('cierre_id', sin.data!))
      .data;
    expect(gasto).toEqual([{ categoria_id: sistema }]);
  });

  it('la función que arma las salidas es interna: nadie la llama desde afuera (42501)', async () => {
    const cierre = (await guardar('caja', datosDeCierre(diaLibre()))).data!;
    for (const rol of ['caja', 'admin'] as RolDePrueba[]) {
      const { error } = await (
        await clienteComo(rol)
      ).rpc('cierres_guardar_salidas', {
        el_local: await idDelLocalPrincipal(secreto()),
        el_cierre: cierre,
        la_fecha: '2010-01-01',
        el_turno: 1,
        datos: {},
        editando: false,
      });
      expect(error?.code).toBe('42501');
    }
  });
});
