import { afterAll, describe, expect, it } from 'vitest';
import { registrosDe } from '../consultas-de-prueba';
import { borrarInsumos, sembrarInsumo } from '../materia-prima-de-prueba';
import { borrarProveedores, sembrarProveedor } from '../proveedores-de-prueba';
import { clienteComo } from '../sesiones';

// La columna busqueda la calcula la base desde el nombre: la auditoría no la cuenta como un dato
// aparte, ni al crear ni al cambiar (pedidos 173 y 208). Cuentas lo prueba en contrasenas.
const insumos: string[] = [];
const proveedores: string[] = [];

afterAll(async () => {
  await borrarInsumos(insumos);
  await borrarProveedores(proveedores);
});

type Registro = Awaited<ReturnType<typeof registrosDe>>[number];

function columnasAnotadas(registros: Registro[]): string[] {
  return registros.flatMap((r) => [
    ...Object.keys((r.antes ?? {}) as object),
    ...Object.keys((r.despues ?? {}) as object),
  ]);
}

async function renombrar(tabla: 'insumos' | 'proveedores', id: string, nombre: string) {
  const { error } = await (await clienteComo('admin')).from(tabla).update({ nombre }).eq('id', id);
  expect(error).toBeNull();
}

describe('la auditoría no anota la columna de búsqueda', () => {
  it('de un insumo, ni al crearlo ni al renombrarlo', async () => {
    const insumo = await sembrarInsumo();
    insumos.push(insumo.id);
    await renombrar('insumos', insumo.id, `${insumo.nombre} nuevo`);
    const registros = await registrosDe(insumo.id);
    expect(registros.map((r) => r.accion)).toEqual(['alta', 'cambio']);
    expect(columnasAnotadas(registros)).not.toContain('busqueda');
  });

  it('de un proveedor, ni al crearlo ni al renombrarlo', async () => {
    const proveedor = await sembrarProveedor();
    proveedores.push(proveedor.id);
    await renombrar('proveedores', proveedor.id, `${proveedor.nombre} nuevo`);
    const registros = await registrosDe(proveedor.id);
    expect(registros.map((r) => r.accion)).toEqual(['alta', 'cambio']);
    expect(columnasAnotadas(registros)).not.toContain('busqueda');
  });
});
