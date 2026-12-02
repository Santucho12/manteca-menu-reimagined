import { COLORES_DE_LOS_DIEZ } from './coloresDeGraficos';

/**
 * Las tajadas de un total repartido (Cobros). Por excepción a la regla de color del sistema, que
 * distingue solo con violeta, naranja y rojo, las tortas suman verde y azul para que cada tajada se
 * vea distinta (Santiago, 2026-11-28, pedido 150). Lo que no es nada en especial (Sin medio, Sin
 * tipo, Otro, lo juntado en Otros) va en gris.
 */
export const COLORES_DE_TORTA = [
  '#8b5cf6',
  '#f97316',
  '#f43f5e',
  '#10b981',
  '#3b82f6',
  '#c4b5fd',
] as const;
export const GRIS_DE_TORTA = '#cbd5e1';

export type Rebanada = {
  clave: string;
  nombre: string;
  montoCentavos: number;
  porcentaje: number;
  color: string;
};

type Repartida = { clave: string; texto: string; montoCentavos: number };

const MAXIMO = COLORES_DE_TORTA.length;
const EN_GRIS = new Set(['sin_medio', 'sin-tipo', 'otros']);
// Por nombre: lo que no es nada en especial, en Cobros y en Gastos.
const NOMBRES_EN_GRIS = new Set(['otro', 'sin proveedor', 'sin clasificar']);
const enGris = (r: { clave: string; nombre: string }) =>
  EN_GRIS.has(r.clave) || NOMBRES_EN_GRIS.has(r.nombre.trim().toLowerCase());

const conUnDecimal = (monto: number, total: number) => Math.round((monto * 1000) / total) / 10;

function juntarElResto(filas: { clave: string; nombre: string; montoCentavos: number }[]) {
  if (filas.length <= MAXIMO) return filas;
  const resto = filas.slice(MAXIMO - 1).reduce((s, f) => s + f.montoCentavos, 0);
  return [...filas.slice(0, MAXIMO - 1), { clave: 'otros', nombre: 'Otros', montoCentavos: resto }];
}

/** Cada fila con algo, en su orden, con su color y lo que representa del total. */
export function rebanadasDelReparto(filas: Repartida[]): Rebanada[] {
  const conAlgo = filas.filter((f) => f.montoCentavos > 0);
  const total = conAlgo.reduce((s, f) => s + f.montoCentavos, 0);
  if (total === 0) return [];
  const visibles = juntarElResto(conAlgo.map((f) => ({ ...f, nombre: f.texto })));
  const colorDe = repartirColores(visibles);
  return visibles.map(({ clave, nombre, montoCentavos }) => ({
    clave,
    nombre,
    montoCentavos,
    porcentaje: conUnDecimal(montoCentavos, total),
    color: colorDe({ clave, nombre }),
  }));
}

// Los que tienen su color siempre (Santiago, 2026-11-28): el efectivo es plata que entra, en verde;
// Pedidos Ya, en rojo, se llame como se llame en Tipos de venta.
const VERDE = '#10b981';
const ROJO = '#f43f5e';
const fijoDe = (r: { clave: string; nombre: string }) => {
  if (r.clave === 'efectivo') return VERDE;
  return r.nombre.toLowerCase().replace(/\s+/g, '') === 'pedidosya' ? ROJO : null;
};

/** El color de cada tajada: gris, el fijo, o el siguiente libre sin repetir los fijos. */
function repartirColores(visibles: { clave: string; nombre: string }[]) {
  const fijos = new Set<string>(visibles.flatMap((r) => fijoDe(r) ?? []));
  const libres = COLORES_DE_TORTA.filter((c) => !fijos.has(c));
  let siguiente = 0;
  return (r: { clave: string; nombre: string }) =>
    enGris(r) ? GRIS_DE_TORTA : (fijoDe(r) ?? libres[siguiente++ % libres.length]!);
}

/**
 * El color de cada fila de un reparto en barras (Gastos, pedido 158): uno distinto por fila, en
 * orden, con los de Los diez que más vendieron; Sin proveedor, Sin clasificar y Otro, en gris.
 */
export function coloresDeLasFilas(filas: { clave: string; texto: string }[]): string[] {
  let siguiente = 0;
  return filas.map((f) => {
    const nombre = f.texto.trim().toLowerCase();
    if (enGris({ clave: f.clave, nombre })) return GRIS_DE_TORTA;
    return COLORES_DE_LOS_DIEZ[siguiente++ % COLORES_DE_LOS_DIEZ.length]!;
  });
}
