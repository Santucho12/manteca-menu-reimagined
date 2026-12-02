import { afterAll, describe, expect, it } from 'vitest';
import { insumosParaElegir, listarInsumos } from '../../src/lib/materia-prima/consultas';
import { listarProveedores } from '../../src/lib/proveedores/consultas';
import { borrarInsumos, sembrarFormaDeCompra, sembrarInsumo } from '../materia-prima-de-prueba';
import { borrarProveedores, sembrarProveedor } from '../proveedores-de-prueba';
import { clienteComo } from '../sesiones';

// Materia prima se filtra por proveedor y Proveedores por materia prima (Santiago, 2026-11-24).
const insumos: string[] = [];
const proveedores: string[] = [];

afterAll(async () => {
  await borrarProveedores(proveedores);
  await borrarInsumos(insumos);
});

/** Un proveedor que vende una presentacion de un insumo, y otro insumo que no le compra. */
async function sembrar() {
  const proveedor = await sembrarProveedor();
  proveedores.push(proveedor.id);
  const [suyo, ajeno] = [await sembrarInsumo(), await sembrarInsumo()];
  insumos.push(suyo.id, ajeno.id);
  await sembrarFormaDeCompra({
    insumoId: suyo.id,
    localId: suyo.local_id,
    proveedorId: proveedor.id,
  });
  await sembrarFormaDeCompra({
    insumoId: ajeno.id,
    localId: ajeno.local_id,
    proveedorId: null,
    precioCentavos: null,
  });
  return { proveedor, suyo, ajeno };
}

const TODOS = { busqueda: null, desactivados: false, pagina: 1, proveedor: null };
const TODOS_LOS_PROVEEDORES = { busqueda: null, desactivados: false, pagina: 1, insumo: null };

describe('Materia prima por proveedor', () => {
  it('muestra solo los insumos que se le compran', async () => {
    const { proveedor, suyo } = await sembrar();
    const admin = await clienteComo('admin');
    const lista = await listarInsumos(admin, { ...TODOS, proveedor: proveedor.id });
    expect(lista.filas.map((f) => f.id)).toEqual([suyo.id]);
    expect(lista.total).toBe(1);
  });

  it('un proveedor que no vende nada deja la lista vacia', async () => {
    const proveedor = await sembrarProveedor();
    proveedores.push(proveedor.id);
    const admin = await clienteComo('admin');
    const lista = await listarInsumos(admin, { ...TODOS, proveedor: proveedor.id });
    expect(lista).toEqual({ filas: [], total: 0, pagina: 1 });
  });
});

describe('Proveedores por materia prima', () => {
  it('muestra solo a quienes se les compra ese insumo', async () => {
    const { proveedor, suyo } = await sembrar();
    const admin = await clienteComo('admin');
    const lista = await listarProveedores(admin, { ...TODOS_LOS_PROVEEDORES, insumo: suyo.id });
    expect(lista.filas.map((f) => f.id)).toEqual([proveedor.id]);
    expect(lista.total).toBe(1);
  });

  it('un insumo que no se le compra a nadie deja la lista vacia', async () => {
    const { ajeno } = await sembrar();
    const admin = await clienteComo('admin');
    const lista = await listarProveedores(admin, { ...TODOS_LOS_PROVEEDORES, insumo: ajeno.id });
    expect(lista).toEqual({ filas: [], total: 0, pagina: 1 });
  });
});

describe('insumosParaElegir', () => {
  it('ofrece los activos; uno desactivado, solo si es el elegido', async () => {
    const [activo, apagado] = [await sembrarInsumo(), await sembrarInsumo({ activo: false })];
    insumos.push(activo.id, apagado.id);
    const admin = await clienteComo('admin');
    const ids = (await insumosParaElegir(admin, null)).map((i) => i.id);
    expect(ids).toContain(activo.id);
    expect(ids).not.toContain(apagado.id);
    const conElegido = (await insumosParaElegir(admin, apagado.id)).map((i) => i.id);
    expect(conElegido).toContain(apagado.id);
  });
});
