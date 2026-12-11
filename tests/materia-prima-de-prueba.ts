import { randomUUID } from 'node:crypto';
import { clienteSecretoDePruebas } from './clientes';
import { asegurarLocalB, idDelLocalPrincipal } from './locales';
import { sembrarProveedor } from './proveedores-de-prueba';

export type UnidadDeUso = 'g' | 'ml' | 'unidad';
export type SemillaDeInsumo = {
  otroLocal?: boolean;
  activo?: boolean;
  nombre?: string;
  unidad?: UnidadDeUso;
};
export type InsumoSembrado = { id: string; nombre: string; local_id: string };
export type SemillaDeForma = {
  insumoId: string;
  localId: string;
  proveedorId?: string | null;
  contenido?: number;
  precioCentavos?: number | null;
  activo?: boolean;
};

export function nombreDeInsumo(): string {
  return `Insumo ${randomUUID().slice(0, 8)}`;
}

/** Un insumo de prueba, activo, en gramos y en el local principal salvo que se pida otra cosa. */
export async function sembrarInsumo(semilla: SemillaDeInsumo = {}): Promise<InsumoSembrado> {
  const secreto = clienteSecretoDePruebas();
  const local = semilla.otroLocal ? asegurarLocalB : idDelLocalPrincipal;
  const fila = {
    local_id: await local(secreto),
    nombre: semilla.nombre ?? nombreDeInsumo(),
    unidad_de_uso: semilla.unidad ?? 'g',
    activo: semilla.activo ?? true,
  };
  const { data, error } = await secreto
    .from('insumos')
    .insert(fila)
    .select('id, nombre, local_id')
    .single();
  if (error) throw new Error(`No pude sembrar el insumo: ${error.message}`);
  return data;
}

// Un proveedor fijo por local para el precio de referencia de las formas sembradas sin el suyo:
// el precio vive en la union con un proveedor (pedido 114). No se borra, como el local B.
const DE_REFERENCIA = 'Proveedor de referencia de las pruebas';
async function proveedorDeReferencia(localId: string): Promise<string> {
  const secreto = clienteSecretoDePruebas();
  const { data } = await secreto
    .from('proveedores')
    .select('id')
    .eq('local_id', localId)
    .eq('nombre', DE_REFERENCIA)
    .limit(1);
  if (data?.[0]) return data[0].id;
  const local = await idDelLocalPrincipal(secreto);
  return (await sembrarProveedor({ nombre: DE_REFERENCIA, otroLocal: localId !== local })).id;
}

/** Une un proveedor a una forma de compra con su precio de referencia. */
export async function unirProveedor(
  formaId: string,
  localId: string,
  proveedorId: string,
  precioCentavos: number | null,
): Promise<string> {
  const { data, error } = await clienteSecretoDePruebas()
    .from('proveedores_de_formas')
    .insert({
      local_id: localId,
      proveedor_id: proveedorId,
      forma_de_compra_id: formaId,
      precio_referencia_centavos: precioCentavos,
    })
    .select('id')
    .single();
  if (error) throw new Error(`No pude unir el proveedor: ${error.message}`);
  return data.id;
}

/**
 * Una forma de compra del insumo, "Bolsa de 25 kg" a $32.000 salvo que se pida otra cosa. Con
 * proveedorId: null y sin precio queda sin ningun proveedor.
 */
export async function sembrarFormaDeCompra(semilla: SemillaDeForma): Promise<string> {
  const { data, error } = await clienteSecretoDePruebas()
    .from('formas_de_compra')
    .insert({
      local_id: semilla.localId,
      insumo_id: semilla.insumoId,
      como_se_compra: 'Bolsa de 25 kg',
      contenido: semilla.contenido ?? 25000,
    })
    .select('id')
    .single();
  if (error) throw new Error(`No pude sembrar la forma de compra: ${error.message}`);
  await unirYDesactivar(data.id, semilla);
  return data.id;
}

// A una forma desactivada no se le une nadie: se la desactiva despues de unirla.
async function unirYDesactivar(formaId: string, semilla: SemillaDeForma) {
  const precio = semilla.precioCentavos === undefined ? 3_200_000 : semilla.precioCentavos;
  const proveedor =
    semilla.proveedorId ?? (precio === null ? null : await proveedorDeReferencia(semilla.localId));
  if (proveedor) await unirProveedor(formaId, semilla.localId, proveedor, precio);
  if (semilla.activo === false) {
    await clienteSecretoDePruebas()
      .from('formas_de_compra')
      .update({ activo: false })
      .eq('id', formaId);
  }
}

/** Una fila de una tabla de Materia prima, leida sin RLS. */
export async function filaDe(tabla: 'insumos' | 'formas_de_compra', id: string) {
  const { data, error } = await clienteSecretoDePruebas()
    .from(tabla)
    .select('*')
    .eq('id', id)
    .single();
  if (error) throw new Error(`No encontré ${id} en ${tabla}: ${error.message}`);
  return data as Record<string, unknown>;
}

/** Borra los insumos que creo un test, sus formas de compra y la auditoria de todo. */
/** Los renglones de las preparaciones, que apuntan a los insumos: van antes (pedido 221). */
async function borrarRenglonesDePreparacion(ids: string[]): Promise<void> {
  const secreto = clienteSecretoDePruebas();
  const renglones = await secreto
    .from('renglones_de_preparacion')
    .select('id')
    .or(`preparacion_id.in.(${ids}),insumo_id.in.(${ids})`);
  const deRenglones = (renglones.data ?? []).map((fila) => fila.id);
  await secreto.from('renglones_de_preparacion').delete().in('id', deRenglones);
  await secreto.from('auditoria').delete().in('registro_id', deRenglones);
}

export async function borrarInsumos(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const secreto = clienteSecretoDePruebas();
  await borrarRenglonesDePreparacion(ids);
  const { data } = await secreto.from('formas_de_compra').select('id').in('insumo_id', ids);
  const formas = (data ?? []).map((fila) => fila.id);
  const uniones = await secreto
    .from('proveedores_de_formas')
    .select('id')
    .in('forma_de_compra_id', formas);
  const deUniones = (uniones.data ?? []).map((fila) => fila.id);
  await secreto.from('proveedores_de_formas').delete().in('forma_de_compra_id', formas);
  await secreto.from('formas_de_compra').delete().in('insumo_id', ids);
  await secreto.from('insumos').delete().in('id', ids);
  const { error } = await secreto
    .from('auditoria')
    .delete()
    .in('registro_id', [...ids, ...formas, ...deUniones]);
  if (error) throw new Error(`No pude limpiar la auditoria: ${error.message}`);
}

/** Los ids de los insumos con estos nombres: los que crea una prueba en vivo. */
export async function idsDeInsumosLlamados(nombres: string[]): Promise<string[]> {
  const { data } = await clienteSecretoDePruebas()
    .from('insumos')
    .select('id')
    .in('nombre', nombres);
  return (data ?? []).map((fila) => fila.id);
}
