import { sumarDias } from '../reportes/periodos';

// Las reglas de los avisos de Materia prima en Inicio (Santiago, 2026-11-26, pedido 120).
export const SUBA_FUERTE = 20;
export const DIAS_DE_SUBA = 7;
export const DIFERENCIA_ENTRE_PROVEEDORES = 25;
export const DIAS_DE_PRECIO_VIGENTE = 60;
export const DIAS_DE_PEDIDO = 7;

export type InsumoAvisable = {
  id: string;
  nombre: string;
  activo: boolean;
  /** Una preparación se hace: su costo sale de sus insumos, y se arregla en Costos. */
  esPreparacion?: boolean;
};
export type CompraDeInsumo = {
  insumoId: string;
  formaId: string;
  proveedorId: string;
  compraId: string;
  fecha: string;
  /** Desempata las del mismo dia: cuando se cargo la compra y despues el renglon. */
  orden: string;
  precioCentavos: number;
  contenido: number;
};
/** Lo que hoy se le compra a un proveedor: union, forma y proveedor activos. */
export type UnionDeInsumo = {
  insumoId: string;
  formaId: string;
  proveedorId: string;
  proveedor: string;
  contenido: number;
  referenciaCentavos: number | null;
  /** El dia en que se cambio por ultima vez la referencia. */
  cambiada: string;
};
export type PedidoPendiente = { proveedorId: string; proveedor: string; dia: string };
export type DatosDeMateriaPrima = {
  insumos: InsumoAvisable[];
  /** Los renglones de recetas activas de productos activos. */
  usos: { insumoId: string; recetaId: string }[];
  sinCosto: string[];
  compras: CompraDeInsumo[];
  uniones: UnionDeInsumo[];
  pedidos: PedidoPendiente[];
};

type Nombrado = { id: string; nombre: string };
export type Suba = Nombrado & { porcentaje: number };
export type Desactivado = Nombrado & { recetas: number; esPreparacion?: boolean };
export type Diferencia = Nombrado & { caro: string; barato: string; porcentaje: number };
export type Atrasado = PedidoPendiente & { dias: number };
export type CasosDeMateriaPrima = {
  sinPrecio: InsumoAvisable[];
  subas: Suba[];
  desactivados: Desactivado[];
  diferencias: Diferencia[];
  atrasados: Atrasado[];
};

/** Un precio por lo que trae: se compara cruzado, para no arrastrar decimales. */
type PorUnidad = { precioCentavos: number; contenido: number };

const compararPorUnidad = (a: PorUnidad, b: PorUnidad) =>
  a.precioCentavos * b.contenido - b.precioCentavos * a.contenido;

/** Cuanto mas caro es `caro` que `barato` por unidad de uso; null si no llega al minimo. */
function masCaro(caro: PorUnidad, barato: PorUnidad, minimo: number): number | null {
  const a = caro.precioCentavos * barato.contenido;
  const b = barato.precioCentavos * caro.contenido;
  return a * 100 >= b * (100 + minimo) ? Math.round(((a - b) * 100) / b) : null;
}

const recetasDe = (datos: Pick<DatosDeMateriaPrima, 'usos'>, insumoId: string) =>
  new Set(datos.usos.filter((u) => u.insumoId === insumoId).map((u) => u.recetaId)).size;

/** Los activos que estan en alguna receta y no tienen costo. */
export function insumosSinPrecio(
  datos: Pick<DatosDeMateriaPrima, 'insumos' | 'usos' | 'sinCosto'>,
) {
  const sinCosto = new Set(datos.sinCosto);
  return datos.insumos.filter((i) => i.activo && sinCosto.has(i.id) && recetasDe(datos, i.id) > 0);
}

function desactivados(datos: DatosDeMateriaPrima): Desactivado[] {
  return datos.insumos
    .filter((i) => !i.activo)
    .map(({ id, nombre, esPreparacion }) => ({
      id,
      nombre,
      esPreparacion,
      recetas: recetasDe(datos, id),
    }))
    .filter((d) => d.recetas > 0);
}

const masNuevaPrimero = (a: CompraDeInsumo, b: CompraDeInsumo) =>
  b.fecha.localeCompare(a.fecha) || b.orden.localeCompare(a.orden);

function subaDe(insumo: InsumoAvisable, compras: CompraDeInsumo[], desde: string): Suba[] {
  const [ultima, ...resto] = compras.filter((c) => c.insumoId === insumo.id).sort(masNuevaPrimero);
  if (!ultima || ultima.fecha < desde) return [];
  const anterior = resto.find((c) => c.compraId !== ultima.compraId);
  const porcentaje = anterior ? masCaro(ultima, anterior, SUBA_FUERTE) : null;
  return porcentaje === null ? [] : [{ id: insumo.id, nombre: insumo.nombre, porcentaje }];
}

function subas(datos: DatosDeMateriaPrima, hoy: string): Suba[] {
  const desde = sumarDias(hoy, 1 - DIAS_DE_SUBA);
  return datos.insumos
    .filter((i) => i.activo)
    .flatMap((i) => subaDe(i, datos.compras, desde))
    .sort((a, b) => b.porcentaje - a.porcentaje);
}

type PrecioDeProveedor = PorUnidad & { proveedorId: string; proveedor: string };

/** El precio actual de una union: lo ultimo pagado o, si no se compro, la referencia. */
function precioDeHoy(u: UnionDeInsumo, compras: CompraDeInsumo[], desde: string) {
  const [ultima] = compras
    .filter((c) => c.formaId === u.formaId && c.proveedorId === u.proveedorId)
    .sort(masNuevaPrimero);
  const dia = ultima?.fecha ?? u.cambiada;
  const precioCentavos = ultima?.precioCentavos ?? u.referenciaCentavos;
  if (precioCentavos === null || dia < desde) return [];
  const { proveedorId, proveedor, contenido } = u;
  return [{ proveedorId, proveedor, precioCentavos, contenido: ultima?.contenido ?? contenido }];
}

/** De cada proveedor, su mejor precio; del mas barato al mas caro. */
function mejoresPorProveedor(precios: PrecioDeProveedor[]): PrecioDeProveedor[] {
  const vistos = new Set<string>();
  return [...precios].sort(compararPorUnidad).filter((p) => {
    const nuevo = !vistos.has(p.proveedorId);
    vistos.add(p.proveedorId);
    return nuevo;
  });
}

/** Entre los precios de un mismo tamaño de envase, el mas caro contra el mas barato. */
function brechaDe(precios: PrecioDeProveedor[]) {
  const mejores = mejoresPorProveedor(precios);
  if (mejores.length < 2) return [];
  const [barato, caro] = [mejores[0]!, mejores.at(-1)!];
  const porcentaje = masCaro(caro, barato, DIFERENCIA_ENTRE_PROVEEDORES);
  if (porcentaje === null) return [];
  return [{ caro: caro.proveedor, barato: barato.proveedor, porcentaje }];
}

// Solo envases del mismo tamaño: el grande casi siempre sale menos por kilo, y comparado con el
// chico el aviso quedaria para siempre (Santiago, 2026-11-26). De cada insumo, la mayor brecha.
function diferenciaDe(insumo: InsumoAvisable, datos: DatosDeMateriaPrima, desde: string) {
  const suyas = datos.uniones.filter((u) => u.insumoId === insumo.id);
  const precios = suyas.flatMap((u) => precioDeHoy(u, datos.compras, desde));
  const tamanos = [...new Set(precios.map((p) => p.contenido))];
  const [mayor] = tamanos
    .flatMap((tamano) => brechaDe(precios.filter((p) => p.contenido === tamano)))
    .sort((a, b) => b.porcentaje - a.porcentaje);
  return mayor ? [{ id: insumo.id, nombre: insumo.nombre, ...mayor }] : [];
}

function diferencias(datos: DatosDeMateriaPrima, hoy: string): Diferencia[] {
  const desde = sumarDias(hoy, -DIAS_DE_PRECIO_VIGENTE);
  return datos.insumos
    .filter((i) => i.activo)
    .flatMap((i) => diferenciaDe(i, datos, desde))
    .sort((a, b) => b.porcentaje - a.porcentaje);
}

const diasEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);

const atrasados = (pedidos: PedidoPendiente[], hoy: string): Atrasado[] =>
  pedidos
    .map((p) => ({ ...p, dias: diasEntre(p.dia, hoy) }))
    .filter((p) => p.dias >= DIAS_DE_PEDIDO)
    .sort((a, b) => b.dias - a.dias);

/** Todo lo que hay para avisar de Materia prima, a partir de lo leido. */
export function casosDeMateriaPrima(datos: DatosDeMateriaPrima, hoy: string): CasosDeMateriaPrima {
  return {
    sinPrecio: insumosSinPrecio(datos),
    subas: subas(datos, hoy),
    desactivados: desactivados(datos),
    diferencias: diferencias(datos, hoy),
    atrasados: atrasados(datos.pedidos, hoy),
  };
}
