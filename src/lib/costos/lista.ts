export type FiltroDeCostos = 'todos' | 'debajo' | 'sin_costo';
/** Lo buscado viene vacío si no se busca nada. */
export type FiltrosDeCostos = { filtro: FiltroDeCostos; q: string };

type DeCategoria = { producto: string; categoria: string; categoriaOrden: number };

const comparar = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' });
const sinTildes = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * Los productos agrupados por categoría, en el orden del menú, y cada grupo por nombre: así se
 * encuentra un producto donde está en la carta (pedido 133).
 */
export function porCategoria<T extends DeCategoria>(filas: T[]) {
  const grupos = new Map<string, { categoria: string; orden: number; productos: T[] }>();
  for (const fila of filas) {
    const grupo = grupos.get(fila.categoria) ?? {
      categoria: fila.categoria,
      orden: fila.categoriaOrden,
      productos: [],
    };
    grupo.productos.push(fila);
    grupos.set(fila.categoria, grupo);
  }
  return [...grupos.values()]
    .sort((a, b) => a.orden - b.orden || comparar(a.categoria, b.categoria))
    .map(({ categoria, productos }) => ({
      categoria,
      productos: productos.sort((a, b) => comparar(a.producto, b.producto)),
    }));
}

/** Lo que coincide con lo buscado, en el producto o en su categoría, sin mirar tildes. */
export function buscarEnCostos<T extends DeCategoria>(filas: T[], q: string): T[] {
  const buscado = sinTildes(q.trim());
  if (!buscado) return filas;
  return filas.filter((f) => sinTildes(`${f.producto} ${f.categoria}`).includes(buscado));
}

type ConEstado = DeCategoria & {
  presentaciones: { estado: string; debajo: boolean; costo: number | null }[];
};

function cumple(fila: ConEstado, filtro: FiltroDeCostos): boolean {
  if (filtro === 'debajo') return fila.presentaciones.some((p) => p.debajo);
  // Lo mismo que cuenta el número Sin costo de arriba (Santiago, 2026-11-28).
  if (filtro === 'sin_costo') return fila.presentaciones.some((p) => p.costo === null);
  return true;
}

/** La tabla, filtrada y buscada; los números de arriba cuentan la lista entera (revisión 2026-11-28). */
export function filtrarCostos<T extends ConEstado>(filas: T[], filtros: FiltrosDeCostos): T[] {
  return buscarEnCostos(
    filas.filter((fila) => cumple(fila, filtros.filtro)),
    filtros.q,
  );
}

type Apagada = { producto_id: string; presentacion_id: string };

/** Las formas de la categoria menos las que el producto no vende: no entran en Costos (pedido 132). */
export function sinLasApagadas<T extends { id: string }>(
  formas: T[],
  apagadas: Apagada[],
  productoId: string,
): T[] {
  const suyas = new Set(
    apagadas.filter((a) => a.producto_id === productoId).map((a) => a.presentacion_id),
  );
  return formas.filter((f) => !suyas.has(f.id));
}
