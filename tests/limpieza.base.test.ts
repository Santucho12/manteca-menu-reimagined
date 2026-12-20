import { describe, expect, it } from 'vitest';
import { compraParaEditar } from '../src/lib/compras/edicion';
import { editarLoQueVino } from '../src/lib/compras/escritura';
import { diaEnArgentina } from '../src/lib/fechas';
import type { Json } from '../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from './clientes';
import { SiembraDeCompras, unaClave } from './compras-de-prueba';
import { borrarFilas } from './limpieza';
import { clienteComo } from './sesiones';

// Los tests limpian lo que crean: si un borrado falla, lo dicen. Callado, dejó 258 proveedores de
// prueba en la base (2026-12-20).
const HOY = diaEnArgentina(new Date());
const admin = () => clienteComo('admin');

const dosBolsas = (formaId: string) => [
  { forma_de_compra_id: formaId, cantidad: 2, precio_unitario_centavos: 9_000 },
];

async function comprar(siembra: SiembraDeCompras) {
  const { id: proveedorId } = await siembra.proveedor();
  const { id: formaId } = await siembra.forma(proveedorId);
  const renglones = dosBolsas(formaId);
  const pago: Json = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
  const datos = { proveedor_id: proveedorId, fecha: HOY, clave: unaClave(), pago, renglones };
  const { data, error } = await (await admin()).rpc('compras_recibir', { datos });
  if (error) throw new Error(`No pude cargar la compra: ${error.message}`);
  return { proveedorId, formaId, compraId: data };
}

/** Lo que vino, cargado en un gasto de Mercadería que ya estaba. */
async function detallarUnGasto(siembra: SiembraDeCompras, proveedorId: string, formaId: string) {
  const gasto = await siembra.gastoDeMercaderia(proveedorId, 18_000, HOY);
  const datos = { gasto_id: gasto, proveedor_id: proveedorId, clave: unaClave() };
  const renglones = dosBolsas(formaId);
  return (await admin()).rpc('compras_desde_gasto', { datos: { ...datos, renglones } });
}

/** Vino menos de lo pagado: la diferencia queda en una nota de crédito de esa compra. */
async function conSuNota(compraId: string) {
  const { inicial } = (await compraParaEditar(await admin(), compraId))!;
  const renglones = [{ ...inicial.renglones[0]!, cantidad: '1' }];
  const diferencia = { como: 'nota_de_credito' as const, vencimiento: '' };
  return editarLoQueVino(await admin(), { ...inicial, renglones, diferencia }, unaClave());
}

const quedan = async (tabla: 'proveedores' | 'insumos', ids: string[]) =>
  (await clienteSecretoDePruebas().from(tabla).select('id').in('id', ids)).data;

describe('la limpieza de los tests', () => {
  it('una compra con su nota de crédito y otra de un gasto que ya estaba no dejan nada', async () => {
    const siembra = new SiembraDeCompras();
    const { proveedorId, formaId, compraId } = await comprar(siembra);
    expect((await conSuNota(compraId)).ok).toBe(true);
    expect((await detallarUnGasto(siembra, proveedorId, formaId)).error).toBeNull();
    await siembra.borrar();
    expect(await quedan('proveedores', siembra.proveedores)).toEqual([]);
    expect(await quedan('insumos', siembra.insumos)).toEqual([]);
  }, 60_000);

  it('si la base no deja borrar algo, avisa', async () => {
    const siembra = new SiembraDeCompras();
    const { proveedorId } = await comprar(siembra);
    await expect(borrarFilas('proveedores', 'id', [proveedorId])).rejects.toThrow(
      'No pude limpiar proveedores',
    );
    await siembra.borrar();
  }, 60_000);
});
