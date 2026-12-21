import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { guardarMargenes } from '../../src/lib/costos/escritura';
import { crearClienteSinSesion } from '../../src/lib/supabase/sin-sesion';
import { clienteSecretoDePruebas } from '../clientes';
import type { RolDePrueba } from '../cuentas';
import {
  borrarCuentaTemporal,
  crearCuentaTemporal,
  type CuentaTemporal,
} from '../cuentas-temporales';
import { idDelLocalPrincipal } from '../locales';
import { borrarProveedores, sembrarProveedor } from '../proveedores-de-prueba';
import { clienteComo } from '../sesiones';

const SIN_PERMISO: RolDePrueba[] = ['invitado', 'caja', 'desactivado', 'adminOtroLocal'];

async function registrosQueVe(rol: RolDePrueba, id: string) {
  const { data, error } = await (
    await clienteComo(rol)
  )
    .from('auditoria')
    .select('accion')
    .eq('registro_id', id);
  expect(error).toBeNull();
  return data;
}

describe('RLS de auditoria', () => {
  // Al crearse, la cuenta deja su alta en la auditoria del local A.
  let cuenta: CuentaTemporal;
  let proveedor = '';

  beforeAll(async () => {
    cuenta = await crearCuentaTemporal();
    proveedor = (await sembrarProveedor()).id;
  });

  afterAll(async () => {
    await borrarCuentaTemporal(cuenta.id);
    await borrarProveedores([proveedor]);
    const secreto = clienteSecretoDePruebas();
    await secreto
      .from('configuracion_de_costos')
      .delete()
      .eq('local_id', await idDelLocalPrincipal(secreto));
  });

  it('el admin ve la auditoria de su local, tambien la de las cuentas', async () => {
    expect((await registrosQueVe('admin', cuenta.id))?.length).toBeGreaterThan(0);
    expect((await registrosQueVe('admin', proveedor))?.length).toBeGreaterThan(0);
  });

  // Pedido 243: el encargado opera el local, pero no entra a Usuarios ni ve los recargos.
  it('el encargado ve la de lo que opera, no la de las cuentas', async () => {
    expect((await registrosQueVe('encargado', proveedor))?.length).toBeGreaterThan(0);
    expect(await registrosQueVe('encargado', cuenta.id)).toEqual([]);
  });

  it('el encargado no ve los cambios de los recargos', async () => {
    const deRecargos = async (rol: RolDePrueba) => {
      const { data, error } = await (
        await clienteComo(rol)
      )
        .from('auditoria')
        .select('id')
        .eq('tabla', 'configuracion_de_costos')
        .limit(1);
      expect(error).toBeNull();
      return data;
    };
    const admin = await clienteComo('admin');
    expect(await guardarMargenes(admin, { objetivo: 150, minimo: 90 })).toMatchObject({
      ok: true,
    });
    expect(await deRecargos('admin')).toHaveLength(1);
    expect(await deRecargos('encargado')).toEqual([]);
  });

  it.each(SIN_PERMISO)('%s no ve esa auditoria', async (rol) => {
    expect(await registrosQueVe(rol, cuenta.id)).toEqual([]);
    expect(await registrosQueVe(rol, proveedor)).toEqual([]);
  });

  it('el visitante sin sesion no puede leer la auditoria', async () => {
    const { data, error } = await crearClienteSinSesion().from('auditoria').select('accion');
    expect(error?.code).toBe('42501');
    expect(data).toBeNull();
  });

  it('nadie puede escribir, cambiar ni borrar la auditoria', async () => {
    const admin = await clienteComo('admin');
    const alta = await admin
      .from('auditoria')
      .insert({ tabla: 'x', registro_id: 'x', accion: 'alta' });
    const cambio = await admin
      .from('auditoria')
      .update({ motivo: 'x' })
      .eq('registro_id', cuenta.id);
    const baja = await admin.from('auditoria').delete().eq('registro_id', cuenta.id);
    expect([alta.error?.code, cambio.error?.code, baja.error?.code]).toEqual([
      '42501',
      '42501',
      '42501',
    ]);
  });
});
