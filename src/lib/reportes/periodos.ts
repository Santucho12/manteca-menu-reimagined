import { fechaParaMostrar, mesDe } from '../gastos/pantalla';
import { esFechaValida } from '../gastos/vencimientos';
import { numeroDePagina, unValor } from '../usuarios/presentacion';

export type Periodo = { desde: string; hasta: string };
/** El período, la página de la tabla principal y el bloque que se abrió entero, si hay. */
export type PeriodosDelReporte = { actual: Periodo; pagina: number; abrir: string | null };
export type ParametrosDeReporte = Record<string, string | string[] | undefined>;

const UN_DIA = 86_400_000;
const aTiempo = (dia: string) => Date.parse(`${dia}T00:00:00Z`);
const aDia = (tiempo: number) => new Date(tiempo).toISOString().slice(0, 10);

export const sumarDias = (dia: string, dias: number) => aDia(aTiempo(dia) + dias * UN_DIA);
export const diasDe = (periodo: Periodo) =>
  Math.round((aTiempo(periodo.hasta) - aTiempo(periodo.desde)) / UN_DIA) + 1;

const empiezaElDiaUno = (p: Periodo) =>
  p.desde.slice(8) === '01' && p.desde.slice(0, 7) === p.hasta.slice(0, 7);

/**
 * Del 1 a un dia del mes contra los mismos dias del mes anterior, como Inicio: el 11 compara
 * del 1 al 11 de cada mes. Un mes entero, o un dia que el mes anterior no tiene, contra el mes
 * anterior entero.
 */
function mismosDiasDelMesAnterior(periodo: Periodo): Periodo {
  const anterior = mesDe(sumarDias(periodo.desde, -1));
  if (periodo.hasta === mesDe(periodo.hasta).hasta) return anterior;
  const hasta = `${anterior.desde.slice(0, 8)}${periodo.hasta.slice(8)}`;
  return { desde: anterior.desde, hasta: hasta < anterior.hasta ? hasta : anterior.hasta };
}

/** Con qué compara Inicio un mes. */
export function periodoAnterior(periodo: Periodo): Periodo {
  if (empiezaElDiaUno(periodo)) return mismosDiasDelMesAnterior(periodo);
  return {
    desde: sumarDias(periodo.desde, -diasDe(periodo)),
    hasta: sumarDias(periodo.desde, -1),
  };
}

const fechaDe = (texto: string | undefined) => (texto && esFechaValida(texto) ? texto : null);
const ordenado = (a: string, b: string): Periodo =>
  a <= b ? { desde: a, hasta: b } : { desde: b, hasta: a };

/** El período leído de la URL; sin fechas, del 1 a hoy en Argentina. */
export function periodosDelReporte(
  parametros: ParametrosDeReporte,
  hoy: string,
): PeriodosDelReporte {
  const actual = ordenado(
    fechaDe(unValor(parametros.desde)) ?? mesDe(hoy).desde,
    fechaDe(unValor(parametros.hasta)) ?? hoy,
  );
  return {
    actual,
    pagina: numeroDePagina(unValor(parametros.pagina)),
    abrir: bloqueDe(parametros),
  };
}

// El nombre de un bloque es corto y sin nada raro: lo demás no abre nada.
const bloqueDe = (parametros: ParametrosDeReporte) => {
  const valor = unValor(parametros.abrir);
  return valor && /^[a-z-]{1,30}$/.test(valor) ? valor : null;
};

type Enlace = {
  actual: Periodo;
  pagina?: number;
  abrir?: string | null;
  /** Lo propio del apartado, como la vista de Productos. */
  extra?: Record<string, string>;
};

export function enlaceDeReporte(ruta: string, enlace: Enlace): string {
  const parametros = new URLSearchParams(enlace.actual);
  for (const [clave, valor] of Object.entries(enlace.extra ?? {})) parametros.set(clave, valor);
  if (enlace.pagina && enlace.pagina > 1) parametros.set('pagina', String(enlace.pagina));
  if (enlace.abrir) parametros.set('abrir', enlace.abrir);
  return `${ruta}?${parametros.toString()}`;
}

export const textoDePeriodo = (periodo: Periodo) =>
  `del ${fechaParaMostrar(periodo.desde)} al ${fechaParaMostrar(periodo.hasta)}`;
