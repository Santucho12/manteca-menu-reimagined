import type { EstadoDelCosto } from '../costos/calculo';

// Las reglas de los avisos de Menu en Inicio (Santiago, 2026-11-26, pedido 121).
/** Desde cuantas veces mas o menos que lo normal un precio parece mal tipeado. */
export const VECES_DE_PRECIO_RARO = 4;
/** Con menos precios en esa forma no se sabe que es lo normal en la categoria. */
export const PRECIOS_PARA_COMPARAR = 4;

export type FormaDeCarta = {
  presentacionId: string;
  nombre: string;
  estado: EstadoDelCosto;
  precio: number | null;
  porcentaje: number | null;
  /** Debajo del margen minimo: ya lo avisa Costos. */
  debajo: boolean;
};
export type ProductoDeCarta = {
  id: string;
  nombre: string;
  categoriaId: string;
  categoria: string;
  /** Visible, en una categoria visible. */
  enLaCarta: boolean;
  formas: FormaDeCarta[];
};
type Nombrado = { id: string; nombre: string };
export type DatosDeMenu = {
  productos: ProductoDeCarta[];
  categoriasVisibles: Nombrado[];
  /** Los ids de los 5 que mas plata dejaron en el mes. */
  masVendidos: string[];
  objetivo: number;
};

export type SinMedida = { categoriaId: string; categoria: string; forma: string };
export type PocoMargen = Nombrado & { porcentaje: number };
export type PrecioRaro = Nombrado & { forma: string; precio: number; normal: number };
export type CasosDeMenu = {
  sinMedida: SinMedida[];
  sinReceta: Nombrado[];
  pocoMargen: PocoMargen[];
  sinPrecio: Nombrado[];
  raros: PrecioRaro[];
  vacias: Nombrado[];
  objetivo: number;
};

const nombrado = ({ id, nombre }: Nombrado) => ({ id, nombre });

// Solo las formas que se venden: sin precio, el producto no viene asi.
function sinMedida(productos: ProductoDeCarta[]): SinMedida[] {
  const vistas = new Map<string, SinMedida>();
  for (const p of productos) {
    for (const f of p.formas) {
      if (f.estado !== 'sin_unidades' || f.precio === null) continue;
      const { categoriaId, categoria } = p;
      vistas.set(f.presentacionId, { categoriaId, categoria, forma: f.nombre });
    }
  }
  return [...vistas.values()];
}

const sinReceta = (productos: ProductoDeCarta[]) =>
  productos.filter((p) => p.formas.some((f) => f.estado === 'sin_receta')).map(nombrado);

/** La forma que menos deja, si no llega al objetivo. */
function peorBajoElObjetivo(producto: ProductoDeCarta, objetivo: number): PocoMargen[] {
  if (producto.formas.some((f) => f.debajo)) return [];
  const porcentajes = producto.formas.flatMap((f) => (f.porcentaje === null ? [] : [f.porcentaje]));
  const peor = Math.min(...porcentajes);
  return porcentajes.length > 0 && peor < objetivo
    ? [{ ...nombrado(producto), porcentaje: peor }]
    : [];
}

function pocoMargen({ productos, masVendidos, objetivo }: DatosDeMenu): PocoMargen[] {
  return masVendidos.flatMap((id) => {
    const producto = productos.find((p) => p.id === id);
    return producto ? peorBajoElObjetivo(producto, objetivo) : [];
  });
}

// Solo si no tiene ningun precio: un cafe puede no venir en tamaño grande.
const sinPrecio = (productos: ProductoDeCarta[]) =>
  productos.filter((p) => p.enLaCarta && p.formas.every((f) => f.precio === null)).map(nombrado);

type PrecioCargado = Nombrado & { forma: string; presentacionId: string; precio: number };

const preciosCargados = (productos: ProductoDeCarta[]): PrecioCargado[] =>
  productos.flatMap((p) =>
    p.formas.flatMap(({ presentacionId, nombre: forma, precio }) =>
      precio === null ? [] : [{ ...nombrado(p), forma, presentacionId, precio }],
    ),
  );

function mediana(valores: number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio]! : Math.round((orden[medio - 1]! + orden[medio]!) / 2);
}

const esRaro = (precio: number, normal: number) =>
  precio >= normal * VECES_DE_PRECIO_RARO || precio * VECES_DE_PRECIO_RARO <= normal;

function rarosDe(deLaForma: PrecioCargado[]): PrecioRaro[] {
  if (deLaForma.length < PRECIOS_PARA_COMPARAR) return [];
  const normal = mediana(deLaForma.map((p) => p.precio));
  return deLaForma
    .filter((p) => esRaro(p.precio, normal))
    .map(({ id, nombre, forma, precio }) => ({ id, nombre, forma, precio, normal }));
}

/** Cada precio contra lo normal de su forma, que es de una sola categoria. */
function raros(productos: ProductoDeCarta[]): PrecioRaro[] {
  const cargados = preciosCargados(productos);
  const formas = [...new Set(cargados.map((p) => p.presentacionId))];
  return formas.flatMap((id) => rarosDe(cargados.filter((p) => p.presentacionId === id)));
}

function vacias({ productos, categoriasVisibles }: DatosDeMenu) {
  const conAlgo = new Set(productos.filter((p) => p.enLaCarta).map((p) => p.categoriaId));
  return categoriasVisibles.filter((c) => !conAlgo.has(c.id));
}

/** Todo lo que hay para avisar del Menu, a partir de lo leido. */
export function casosDeMenu(datos: DatosDeMenu): CasosDeMenu {
  return {
    sinMedida: sinMedida(datos.productos),
    sinReceta: sinReceta(datos.productos),
    pocoMargen: pocoMargen(datos),
    sinPrecio: sinPrecio(datos.productos),
    raros: raros(datos.productos),
    vacias: vacias(datos),
    objetivo: datos.objetivo,
  };
}
