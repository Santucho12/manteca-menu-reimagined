import { clienteSecretoDePruebas } from './clientes';
import { borrarInsumos, sembrarFormaDeCompra, sembrarInsumo } from './materia-prima-de-prueba';
import {
  borrarMenuDePrueba,
  sembrarCategoria,
  sembrarProducto,
  type CategoriaSembrada,
} from './menu-de-prueba';
import type { UnidadDeUso } from './materia-prima-de-prueba';
import { borrarFilas } from './limpieza';

export type Renglon = { insumo_id: string; cantidad: number };
export type DatosDeReceta = {
  producto_id: string;
  presentacion_id?: string | null;
  rinde?: number;
  desperdicio_porcentaje?: number;
  renglones: Renglon[];
};

/** Lo que crea una prueba de costos, para borrarlo al final en el orden que piden las FK. */
export class SiembraDeCostos {
  categorias: string[] = [];
  insumos: string[] = [];

  /** Una categoria con Unidad y Docena (u otras formas) y un producto con precio propio en cada una. */
  async menu(
    precios: (number | null)[] = [100_000, 1_000_000],
    presentaciones = ['Unidad', 'Docena'],
  ) {
    const categoria = await sembrarCategoria({ presentaciones });
    this.categorias.push(categoria.id);
    const producto = await sembrarProducto(categoria, { precios });
    return { categoria, producto };
  }

  /** Un insumo con una forma de compra: precio en centavos por el contenido. */
  async insumo(precioCentavos: number | null, contenido = 1, unidad: UnidadDeUso = 'g') {
    const insumo = await sembrarInsumo({ unidad });
    this.insumos.push(insumo.id);
    await sembrarFormaDeCompra({
      insumoId: insumo.id,
      localId: insumo.local_id,
      contenido,
      precioCentavos,
    });
    return insumo;
  }

  /** La receta de un producto nuevo con este insumo, que despues se desactiva (pedido 120). */
  async desactivadoEnReceta(insumoId: string) {
    const { categoria, producto } = await this.menu();
    await sembrarReceta(categoria.localId, producto.id, insumoId);
    const secreto = clienteSecretoDePruebas();
    const { error } = await secreto.from('insumos').update({ activo: false }).eq('id', insumoId);
    if (error) throw new Error(`No pude desactivar el insumo: ${error.message}`);
  }

  /**
   * Un producto con receta para la Unidad y la Docena sin medida en el Menú: la Docena dice
   * «Falta la medida en el Menú o una receta propia», la etiqueta más larga de Costos.
   */
  async sinMedidaEnLaDocena() {
    const { categoria, producto } = await this.menu();
    const insumo = await this.insumo(1_000);
    await sembrarUnidades(categoria, 0, 1);
    await sembrarReceta(categoria.localId, producto.id, insumo.id);
    return producto;
  }

  async borrar() {
    await borrarCostosDe(this.categorias);
    await borrarMenuDePrueba(this.categorias);
    await borrarInsumos(this.insumos);
  }
}

async function sembrarReceta(localId: string, productoId: string, insumoId: string) {
  const secreto = clienteSecretoDePruebas();
  const { data, error } = await secreto
    .from('recetas')
    .insert({ local_id: localId, producto_id: productoId, rinde: 1, desperdicio_porcentaje: 0 })
    .select('id')
    .single();
  if (error) throw new Error(`No pude sembrar la receta: ${error.message}`);
  const renglon = { local_id: localId, receta_id: data.id, insumo_id: insumoId, cantidad: 1 };
  const puesto = await secreto.from('renglones_de_receta').insert(renglon);
  if (puesto.error) throw new Error(`No pude sembrar el renglon: ${puesto.error.message}`);
}

type Medida = { unidades: number } | { gramos: number };

/** Cuanto es una forma de venta, en el Menu (Docena = 12 o Por cuarto = 250 g), sin pantalla. */
async function sembrarMedida(categoria: CategoriaSembrada, indice: number, medida: Medida) {
  const { error } = await clienteSecretoDePruebas()
    .from('presentaciones')
    .update(medida)
    .eq('id', categoria.presentaciones[indice]!.id);
  if (error) throw new Error(`No pude sembrar la medida: ${error.message}`);
}

/** El agregado de una forma en Costos (la caja de la docena), sin pasar por la pantalla. */
export async function sembrarAgregado(
  categoria: CategoriaSembrada,
  indice: number,
  agregadoCentavos: number,
) {
  const { error } = await clienteSecretoDePruebas().from('costos_de_presentacion').insert({
    local_id: categoria.localId,
    presentacion_id: categoria.presentaciones[indice]!.id,
    agregado_centavos: agregadoCentavos,
  });
  if (error) throw new Error(`No pude sembrar el agregado: ${error.message}`);
}

/** Las unidades de una forma en el Menu y, si se pide, su agregado en Costos. */
export async function sembrarUnidades(
  categoria: CategoriaSembrada,
  indice: number,
  unidades: number,
  agregadoCentavos = 0,
) {
  await sembrarMedida(categoria, indice, { unidades });
  if (agregadoCentavos > 0) await sembrarAgregado(categoria, indice, agregadoCentavos);
}

/** Los gramos de una forma que se vende por peso, en el Menu (Por cuarto = 250). */
export const sembrarGramos = (categoria: CategoriaSembrada, indice: number, gramos: number) =>
  sembrarMedida(categoria, indice, { gramos });

async function idsDe(tabla: 'productos' | 'presentaciones', categorias: string[]) {
  const { data } = await clienteSecretoDePruebas()
    .from(tabla)
    .select('id')
    .in('categoria_id', categorias);
  return (data ?? []).map((fila) => fila.id);
}

async function idsDondeEsta(
  tabla: 'recetas' | 'renglones_de_receta' | 'costos_de_presentacion',
  columna: string,
  valores: string[],
) {
  const { data } = await clienteSecretoDePruebas().from(tabla).select('id').in(columna, valores);
  return (data ?? []).map((fila) => fila.id);
}

/** Borra recetas, renglones y unidades de estas categorias, con su auditoria. */
export async function borrarCostosDe(categorias: string[]): Promise<void> {
  if (categorias.length === 0) return;
  const presentaciones = await idsDe('presentaciones', categorias);
  const recetas = await idsDondeEsta(
    'recetas',
    'producto_id',
    await idsDe('productos', categorias),
  );
  const renglones = await idsDondeEsta('renglones_de_receta', 'receta_id', recetas);
  const unidades = await idsDondeEsta('costos_de_presentacion', 'presentacion_id', presentaciones);
  await borrarFilas('renglones_de_receta', 'id', renglones);
  await borrarFilas('recetas', 'id', recetas);
  await borrarFilas('costos_de_presentacion', 'id', unidades);
  await borrarFilas('auditoria', 'registro_id', [...recetas, ...renglones, ...unidades]);
}
