import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearClienteSinSesion } from '../../src/lib/supabase/sin-sesion';
import { borrarAnotados, borrarCierres, datosDeCierre, diaLibre } from '../cierres-de-prueba';
import { clienteSecretoDePruebas } from '../clientes';
import { idDeCuentaDePrueba } from '../consultas-de-prueba';
import type { RolDePrueba } from '../cuentas';
import { idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';

// RLS de lo que se anota en el turno (pedido 105): movimientos_de_caja, ingresos_de_caja y las
// funciones de la caja. Un retiro anotado y un ingreso que ya entró a su cierre son los datos.
const SIN_ACCESO: RolDePrueba[] = ['adminOtroLocal', 'invitado', 'desactivado'];
const SIN_PERMISO: RolDePrueba[] = ['invitado', 'desactivado'];

let fecha: string;
let retiro: string;
let ingreso: string;
let cierre: string;

beforeAll(async () => {
  const secreto = clienteSecretoDePruebas();
  fecha = diaLibre();
  const fila = {
    local_id: await idDelLocalPrincipal(secreto),
    fecha,
    turno: 1,
    creado_por: await idDeCuentaDePrueba('caja'),
  };
  const sembrar = async (tipo: 'retiro' | 'ingreso', detalle: string) => {
    const { data, error } = await secreto
      .from('movimientos_de_caja')
      .insert({ ...fila, tipo, monto_centavos: 1000, detalle })
      .select('id')
      .single();
    if (error) throw new Error(`No pude sembrar lo anotado: ${error.message}`);
    return data.id;
  };
  retiro = await sembrar('retiro', 'Santiago');
  ingreso = await sembrar('ingreso', 'Cambio');
  // La pantalla guarda el cierre sin haber visto lo anotado: el retiro y el ingreso entran solos.
  const { data, error } = await (
    await clienteComo('caja')
  ).rpc('cierres_guardar', {
    datos: datosDeCierre(fecha, { turno: 1, retiros: [], gastos: [], vistos: [] }),
  });
  if (error) throw new Error(`No pude guardar el cierre: ${error.message}`);
  cierre = data;
});

afterAll(async () => {
  await borrarCierres([cierre]);
  await borrarAnotados([retiro, ingreso], []);
});

// Lo que ve cada rol de lo sembrado: el retiro anotado y el ingreso que ya entró a su cierre.
async function filasDe(rol: RolDePrueba, tabla: 'movimientos_de_caja' | 'ingresos_de_caja') {
  const cliente = await clienteComo(rol);
  if (tabla === 'movimientos_de_caja') {
    return cliente.from('movimientos_de_caja').select('id').eq('id', retiro);
  }
  return cliente.from('ingresos_de_caja').select('id').eq('cierre_id', cierre);
}

describe('RLS de movimientos_de_caja', () => {
  it.each(['admin', 'encargado'] as const)('el %s del local ve lo anotado', async (rol) => {
    const { data, error } = await filasDe(rol, 'movimientos_de_caja');
    expect(error).toBeNull();
    expect(data).toEqual([{ id: retiro }]);
  });

  it.each(['caja', ...SIN_ACCESO] as RolDePrueba[])(
    '%s no lo lee de la tabla: 0 filas, sin error',
    async (rol) => {
      const { data, error } = await filasDe(rol, 'movimientos_de_caja');
      expect(error).toBeNull();
      expect(data).toEqual([]);
    },
  );

  it('sin sesión no lee la tabla', async () => {
    const { error } = await crearClienteSinSesion().from('movimientos_de_caja').select('id');
    expect(error?.code).toBe('42501');
  });

  it('nadie escribe directo, ni el admin: se anota y se anula por las funciones', async () => {
    const admin = await clienteComo('admin');
    const crear = await admin.from('movimientos_de_caja').insert({
      fecha,
      turno: 1,
      tipo: 'retiro',
      monto_centavos: 1,
      detalle: 'x',
    });
    const cambiar = await admin
      .from('movimientos_de_caja')
      .update({ monto_centavos: 1 })
      .eq('id', retiro);
    const borrar = await admin.from('movimientos_de_caja').delete().eq('id', retiro);
    expect([crear.error?.code, cambiar.error?.code, borrar.error?.code]).toEqual([
      '42501',
      '42501',
      '42501',
    ]);
    const { data } = await clienteSecretoDePruebas()
      .from('movimientos_de_caja')
      .select('monto_centavos')
      .eq('id', retiro)
      .single();
    expect(data?.monto_centavos).toBe(1000);
  });
});

describe('RLS de ingresos_de_caja', () => {
  it.each(['admin', 'encargado', 'caja'] as RolDePrueba[])(
    '%s lo ve con su cierre',
    async (rol) => {
      const { data, error } = await filasDe(rol, 'ingresos_de_caja');
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    },
  );

  it.each(SIN_ACCESO)('%s no ve los ingresos del cierre: 0 filas, sin error', async (rol) => {
    const { data, error } = await filasDe(rol, 'ingresos_de_caja');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('nadie escribe directo', async () => {
    const admin = await clienteComo('admin');
    const crear = await admin
      .from('ingresos_de_caja')
      .insert({ cierre_id: cierre, monto_centavos: 1, detalle: 'x' });
    const borrar = await admin.from('ingresos_de_caja').delete().eq('cierre_id', cierre);
    expect([crear.error?.code, borrar.error?.code]).toEqual(['42501', '42501']);
  });
});

describe('las funciones de la caja', () => {
  it('sin sesión no se ejecutan', async () => {
    const sinSesion = crearClienteSinSesion();
    const anotar = await sinSesion.rpc('caja_anotar_movimiento', {
      datos: { tipo: 'retiro', monto_centavos: 1, detalle: 'x' },
    });
    const ver = await sinSesion.rpc('caja_movimientos_del_turno');
    expect([anotar.error?.code, ver.error?.code]).toEqual(['42501', '42501']);
  });

  it('el encargado ve lo anotado del turno y las categorías', async () => {
    const cliente = await clienteComo('encargado');
    const ver = await cliente.rpc('caja_movimientos_del_turno', { la_fecha: fecha, el_turno: 1 });
    const categorias = await cliente.rpc('caja_categorias_de_gasto');
    expect([ver.error, categorias.error]).toEqual([null, null]);
  });

  it.each(SIN_PERMISO)('%s no anota, no ve lo anotado ni las categorías', async (rol) => {
    const cliente = await clienteComo(rol);
    const anotar = await cliente.rpc('caja_anotar_movimiento', {
      datos: { tipo: 'retiro', monto_centavos: 1, detalle: 'x' },
    });
    const ver = await cliente.rpc('caja_movimientos_del_turno');
    const categorias = await cliente.rpc('caja_categorias_de_gasto');
    expect([anotar.error?.code, ver.error?.code, categorias.error?.code]).toEqual([
      '42501',
      '42501',
      '42501',
    ]);
  });

  it('caja ve lo anotado del turno, y el admin de otro local no ve nada', async () => {
    const delTurno = { la_fecha: fecha, el_turno: 1 };
    const propio = await (await clienteComo('admin')).rpc('caja_movimientos_del_turno', delTurno);
    expect(propio.error).toBeNull();
    const ajeno = await (
      await clienteComo('adminOtroLocal')
    ).rpc('caja_movimientos_del_turno', delTurno);
    expect(ajeno.error).toBeNull();
    expect(ajeno.data).toEqual([]);
  });

  it('lo anotado que ya entró a un cierre no vuelve a salir como anotado', async () => {
    const { data } = await (
      await clienteComo('admin')
    ).rpc('caja_movimientos_del_turno', {
      la_fecha: fecha,
      el_turno: 1,
    });
    expect(data).toEqual([]);
  });
});
