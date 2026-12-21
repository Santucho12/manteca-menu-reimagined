import { nombreDelMes } from '../gastos/meses';
import { fechaParaMostrar, mesDe } from '../gastos/pantalla';
import { formatearPesos } from '../plata';
import type { FilaDeGasto } from './gastos';
import type { Periodo } from './periodos';

// Balance contesta lo que quiere saber el dueño (Santiago, 2026-11-29, pedido 163).

/** De cada $100 vendidos, cuánto: en centavos de esos $100 ($20,35 es 2035). Sin ventas, nada. */
export function deCada100(montoCentavos: number, vendidoCentavos: number): number | null {
  if (vendidoCentavos <= 0) return null;
  return Math.round((montoCentavos * 10000) / vendidoCentavos);
}

/** Un tramo de la barra «En qué se fue cada $100»: una categoría de gasto o lo que quedó. */
export type Tramo = {
  clave: string;
  nombre: string;
  montoCentavos: number;
  deCada100: number;
  /** Lo que ocupa en la barra, de 0 a 100. */
  ancho: number;
  color: string;
};

// Las categorías distinguen con los colores de las tortas, sin el verde: el verde es lo que quedó.
const COLORES = ['#8b5cf6', '#f97316', '#f43f5e', '#3b82f6', '#c4b5fd'];
const GRIS = '#cbd5e1';
const VERDE = '#10b981';
const MAXIMO_DE_CATEGORIAS = COLORES.length;

/** De la que más se llevó a la que menos; de la sexta en adelante, juntas en Otros. */
function agrupadas(categorias: FilaDeGasto[]): FilaDeGasto[] {
  const ordenadas = [...categorias].sort((a, b) => b.montoCentavos - a.montoCentavos);
  if (ordenadas.length <= MAXIMO_DE_CATEGORIAS) return ordenadas;
  const resto = ordenadas.slice(MAXIMO_DE_CATEGORIAS).reduce((s, c) => s + c.montoCentavos, 0);
  const otros = { clave: 'otros', nombre: 'Otros', montoCentavos: resto };
  return [...ordenadas.slice(0, MAXIMO_DE_CATEGORIAS), otros];
}

// Otros y Sin clasificar no son nada en especial: van en gris y no gastan un color.
const enGris = (c: FilaDeGasto) =>
  c.clave === 'otros' || c.nombre.trim().toLowerCase() === 'sin clasificar';

/** Cada categoría con su color, en orden. */
function coloreadas(categorias: FilaDeGasto[]) {
  let siguiente = 0;
  return categorias.map((c) => ({ ...c, color: enGris(c) ? GRIS : COLORES[siguiente++]! }));
}

/**
 * En qué se fue cada $100 vendidos: cada categoría de gasto y, si quedó algo, lo que quedó. Si se
 * gastó más de lo vendido, la barra se mide contra lo gastado. Sin ventas no hay con qué comparar.
 */
export function enQueSeFue(
  categorias: FilaDeGasto[],
  vendidoCentavos: number,
  teQuedoCentavos: number | null,
): Tramo[] {
  if (vendidoCentavos <= 0) return [];
  const gastado = categorias.reduce((s, c) => s + c.montoCentavos, 0);
  const base = Math.max(vendidoCentavos, gastado);
  const quedo = teQuedoCentavos && teQuedoCentavos > 0 ? teQuedoCentavos : 0;
  const tramos = coloreadas(agrupadas(categorias));
  if (quedo)
    tramos.push({ clave: 'te-quedo', nombre: 'Te quedó', montoCentavos: quedo, color: VERDE });
  return tramos.map((t) => ({
    ...t,
    deCada100: deCada100(t.montoCentavos, vendidoCentavos)!,
    ancho: Math.round((t.montoCentavos * 1000) / base) / 10,
  }));
}

/**
 * Lo que todavía se debe: lo por pagar y los próximos pagos de los fijos que vencen hasta el fin
 * del mes del período, el mismo cálculo que «Falta pagar este mes» en Gastos. No se resta de lo
 * que quedó: un gasto cuenta cuando se paga (Santiago, pedido 65).
 */
export function loQueDebes(
  items: { fecha: string; montoCentavos: number }[],
  periodo: Periodo,
  hoy: string,
) {
  const hasta = mesDe(periodo.hasta).hasta;
  const deEsos = items.filter((i) => i.fecha <= hasta);
  return {
    totalCentavos: deEsos.reduce((s, i) => s + i.montoCentavos, 0),
    cantidad: deEsos.length,
    vencidos: deEsos.filter((i) => i.fecha < hoy).length,
    hasta,
  };
}

type Faltante = { turnosSinCierre: number; pagosVencidos: number; gastosSinClasificar: number };
export type AvisoDeConfianza = { texto: string; donde: 'cierres' | 'gastos' };

const turnos = (n: number) =>
  `${n} ${n === 1 ? 'turno' : 'turnos'} sin cierre: lo retirado y lo que faltó en la caja salen de los cierres`;
const pagos = (n: number) =>
  n === 1
    ? '1 pago vencido sin marcar: si ya lo pagaste, falta en lo gastado'
    : `${n} pagos vencidos sin marcar: si ya los pagaste, faltan en lo gastado`;
const sinClasificar = (n: number) =>
  n === 1
    ? '1 gasto sin clasificar: no se sabe en qué se fue'
    : `${n} gastos sin clasificar: no se sabe en qué se fueron`;

/** Lo que falta cargar para que los números sean reales, con dónde se resuelve. Si nada, nada. */
export function avisosDeConfianza(f: Faltante): AvisoDeConfianza[] {
  const avisos: AvisoDeConfianza[] = [];
  if (f.turnosSinCierre) avisos.push({ texto: turnos(f.turnosSinCierre), donde: 'cierres' });
  if (f.pagosVencidos) avisos.push({ texto: pagos(f.pagosVencidos), donde: 'gastos' });
  if (f.gastosSinClasificar)
    avisos.push({ texto: sinClasificar(f.gastosSinClasificar), donde: 'gastos' });
  return avisos;
}

const MESES_DE_LA_TENDENCIA = 6;

const primeroDeHace = (fecha: string, meses: number) => {
  const [anio, mes] = fecha.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(anio, mes - 1 - meses, 1)).toISOString().slice(0, 10);
};

/** Mes a mes siempre: los últimos seis meses hasta el del período, o el período entero si es más largo. */
export function periodoDeLaTendencia(periodo: Periodo): Periodo {
  const seisMeses = primeroDeHace(periodo.hasta, MESES_DE_LA_TENDENCIA - 1);
  return { desde: periodo.desde < seisMeses ? periodo.desde : seisMeses, hasta: periodo.hasta };
}

const NOTA_DE_MES_A_MES =
  'Los últimos seis meses hasta el del período: ventas, gastos y lo que quedó.';

/** La nota de Mes a mes: si el período corta el último mes, lo dice, porque se ve más bajo. */
export function notaDeMesAMes(periodo: Periodo, hoy: string): string {
  const { hasta } = periodo;
  if (hasta >= hoy || hasta === mesDe(hasta).hasta) return NOTA_DE_MES_A_MES;
  const [mes = ''] = nombreDelMes(hasta.slice(0, 7)).split(' ');
  const conMayuscula = mes.charAt(0).toUpperCase() + mes.slice(1);
  const dia = fechaParaMostrar(hasta).slice(0, 5);
  return `${NOTA_DE_MES_A_MES} ${conMayuscula}, solo hasta el ${dia}.`;
}

/** Debajo de Te quedó: de cada $100 vendidos, cuánto quedó o cuánto se perdió. */
export function textoDeLoQueQuedo(deCada100Centavos: number | null): string {
  if (deCada100Centavos === null) return 'Sin gastos cargados, no se calcula';
  if (deCada100Centavos < 0)
    return `De cada $100 que vendiste, perdiste ${formatearPesos(-deCada100Centavos)}`;
  return `De cada $100 que vendiste, te quedaron ${formatearPesos(deCada100Centavos)}`;
}

/** Debajo de Todavía debés: cuántos pagos y hasta cuándo. */
export function notaDeLoQueDebes({ cantidad, hasta }: { cantidad: number; hasta: string }): string {
  const dia = fechaParaMostrar(hasta).slice(0, 5);
  if (cantidad === 0) return `Nada que venza hasta el ${dia}`;
  return `${cantidad} ${cantidad === 1 ? 'pago' : 'pagos'} hasta el ${dia}`;
}
