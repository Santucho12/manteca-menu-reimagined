import { diasQueNoAbrio } from '../caja/dias';
import { estadoConControles, textosDeControles, type ResultadoDeControl } from '../caja/controles';
import { textoDeDiferenciaDeMedio } from '../caja/diferencias';
import { nombreDeMedio } from '../caja/pantalla';
import type { EstadoDelCierre, Medio } from '../caja/resultado';
import { resultadoDeFila, type FilaConVentas } from '../caja/resultadoDeFila';
import { nombreDelTurno, type Turno } from '../caja/turnos';
import { fechaParaMostrar } from '../gastos/pantalla';
import type { Periodo } from './periodos';
import { cuantas } from './ventas';

/** Lo que devuelve cierres_con_resultado de cada cierre. */
export type CierreLeido = FilaConVentas & {
  id: string;
  fecha: string;
  turno: number;
  cargado_por: string;
  persona_nombre: string;
  anulado: boolean;
};
export type DiferenciaDelMedio = { medio: Medio; diferenciaCentavos: number; fuera: boolean };
export type CierreDelReporte = {
  id: string;
  fecha: string;
  turno: Turno;
  personaId: string;
  persona: string;
  declaradoCentavos: number;
  estado: EstadoDelCierre;
  faltanteCentavos: number;
  sobranteCentavos: number;
  /** Los medios que no dan exacto, cada uno con si pasa la tolerancia. */
  medios: DiferenciaDelMedio[];
  /** Los tipos de venta controlados: si uno no da, el cierre tampoco (pedido 240). */
  controles: ResultadoDeControl[];
  retirosCentavos: number;
  ingresosCentavos: number;
  gastosCentavos: number;
};
export type FilaDeCaja = {
  fecha: string;
  turno: Turno | null;
  cierre: CierreDelReporte | null;
  noAbrio: boolean;
};

const declaradoDe = (c: CierreLeido) =>
  c.efectivo_centavos +
  c.credito_centavos +
  c.debito_centavos +
  c.qr_centavos +
  c.transferencia_centavos;

const sumarLoQue = (medios: DiferenciaDelMedio[], signo: 1 | -1) =>
  medios.reduce((s, m) => s + Math.max(0, signo * m.diferenciaCentavos), 0);

const mediosConDiferencia = (c: CierreLeido) =>
  resultadoDeFila(c)
    .medios.filter((m) => m.diferenciaCentavos !== 0)
    .map(({ medio, diferenciaCentavos, fuera }) => ({ medio, diferenciaCentavos, fuera }));

const datosDelCierre = (c: CierreLeido) => ({
  id: c.id,
  fecha: c.fecha,
  turno: (c.turno === 1 ? 1 : 2) as Turno,
  personaId: c.cargado_por,
  persona: c.persona_nombre,
  declaradoCentavos: declaradoDe(c),
  retirosCentavos: c.retiros_centavos,
  ingresosCentavos: c.ingresos_centavos ?? 0,
  gastosCentavos: c.gastos_centavos,
});

/**
 * Un cierre con el mismo resultado que Control de cierres: cada medio contra la tolerancia, sin
 * que un faltante en uno se tape con un sobrante en otro (pedido 85). Faltante y sobrante suman
 * lo de cada medio, también lo que queda dentro de la tolerancia.
 */
export function cierreDelReporte(
  c: CierreLeido,
  controles: ResultadoDeControl[] = [],
): CierreDelReporte {
  const medios = mediosConDiferencia(c);
  const deLaCaja = medios.some((m) => m.fuera) ? 'con_diferencia' : 'cierra';
  return {
    ...datosDelCierre(c),
    estado: estadoConControles(deLaCaja, controles),
    faltanteCentavos: sumarLoQue(medios, -1),
    sobranteCentavos: sumarLoQue(medios, 1),
    medios,
    controles,
  };
}

/** «Cierra», o cada medio y cada tipo de venta que no da, con lo que falta o sobra. */
export function textosDelCierre(c: CierreDelReporte): string[] {
  if (c.estado === 'cierra') return ['Cierra'];
  const medios = c.medios
    .filter((m) => m.fuera)
    .map((m) => textoDeDiferenciaDeMedio({ medio: m.medio, centavos: m.diferenciaCentavos }));
  return [...medios, ...textosDeControles(c.controles)];
}

type Resumen = {
  cierres: number;
  conDiferencia: number;
  faltanteCentavos: number;
  sobranteCentavos: number;
};
const VACIO: Resumen = { cierres: 0, conDiferencia: 0, faltanteCentavos: 0, sobranteCentavos: 0 };

function sumarAlResumen<T extends Resumen>(previo: T, c: CierreDelReporte): T {
  return {
    ...previo,
    cierres: previo.cierres + 1,
    conDiferencia: previo.conDiferencia + Number(c.estado === 'con_diferencia'),
    faltanteCentavos: previo.faltanteCentavos + c.faltanteCentavos,
    sobranteCentavos: previo.sobranteCentavos + c.sobranteCentavos,
  };
}

/** Las cifras de arriba: cierres, con diferencia, lo que faltó, sobró, salió y entró. */
export function cifrasDeCaja(cierres: CierreDelReporte[]) {
  const sumar = (de: (c: CierreDelReporte) => number) => cierres.reduce((s, c) => s + de(c), 0);
  return {
    ...cierres.reduce(sumarAlResumen, VACIO),
    retirosCentavos: sumar((c) => c.retirosCentavos),
    ingresosCentavos: sumar((c) => c.ingresosCentavos),
    gastosCentavos: sumar((c) => c.gastosCentavos),
  };
}

/** El Mediodía y la Noche, cada uno con sus cierres y lo que faltó y sobró. */
export const porTurno = (cierres: CierreDelReporte[]) =>
  ([1, 2] as const).map((turno) => ({
    turno,
    nombre: nombreDelTurno(turno),
    ...cierres.filter((c) => c.turno === turno).reduce(sumarAlResumen, VACIO),
  }));

/** La línea gris de un turno en el celular: «1 cierre · 1 con diferencia». */
export const detalleDelTurno = (t: Pick<Resumen, 'cierres' | 'conDiferencia'>) =>
  `${cuantas(t.cierres, 'cierre', 'cierres')} · ${t.conDiferencia} con diferencia`;

export type CajaDePersona = Resumen & { persona: string };

/** Lo de caja de cada persona que cargó cierres, por su id. */
export function cajaPorPersona(cierres: CierreDelReporte[]): Map<string, CajaDePersona> {
  const personas = new Map<string, CajaDePersona>();
  for (const c of cierres) {
    const previo = personas.get(c.personaId) ?? { ...VACIO, persona: c.persona };
    personas.set(c.personaId, sumarAlResumen(previo, c));
  }
  return personas;
}

const orden = (fila: FilaDeCaja) => `${fila.fecha}|${fila.turno ?? 3}`;

const noAbrio = (fecha: string): FilaDeCaja => ({
  fecha,
  turno: null,
  cierre: null,
  noAbrio: true,
});

/** Los cierres, los turnos pendientes y los dias que el local no abrio, del mas nuevo al mas viejo. */
export function filasDeCaja(
  cierres: CierreDelReporte[],
  pendientes: { fecha: string; turno: Turno }[],
  sinAbrir: string[] = [],
): FilaDeCaja[] {
  const conCierre = cierres.map((c) => c.fecha);
  return [
    ...cierres.map((cierre) => ({
      fecha: cierre.fecha,
      turno: cierre.turno,
      cierre,
      noAbrio: false,
    })),
    ...pendientes.map(({ fecha, turno }) => ({ fecha, turno, cierre: null, noAbrio: false })),
    ...diasQueNoAbrio({ conCierre, sinAbrir }).map(noAbrio),
  ].sort((a, b) => orden(b).localeCompare(orden(a)));
}

/** Un cierre abre su detalle en Caja; un turno sin cierre o un día sin abrir, nada. */
export const enlaceDeLaFila = (fila: FilaDeCaja) =>
  fila.cierre ? `/admin/caja/cierres/${fila.cierre.id}` : undefined;

/** Cuántas barras lleva el gráfico de Caja como mucho: un mes con dos turnos por día. */
export const MAXIMO_DE_DIFERENCIAS = 31;

// Con un período de más de un año, «27/11» no dice de cuál: va con el año corto.
const fechaCorta = (fecha: string, conAnio: boolean) =>
  conAnio
    ? `${fechaParaMostrar(fecha).slice(0, 6)}${fecha.slice(2, 4)}`
    : fechaParaMostrar(fecha).slice(0, 5);

type Barra = { clave: string; nombre: string; montoCentavos: number };

const barrasDe = (c: CierreDelReporte, conAnio: boolean): Barra[] =>
  c.medios
    .filter((m) => m.fuera)
    .map((m, i) => ({
      clave: `${c.fecha}${c.turno}${i}`,
      nombre: `${fechaCorta(c.fecha, conAnio)} ${nombreDelTurno(c.turno)} · ${nombreDeMedio(m.medio)}`,
      montoCentavos: m.diferenciaCentavos,
    }));

/**
 * Dónde no cierra: una barra por cada medio fuera de la tolerancia de cada cierre, las más grandes
 * si son muchas, del más viejo al más nuevo.
 */
export function diferenciasDelGrafico(cierres: CierreDelReporte[], periodo?: Periodo) {
  const conAnio = !!periodo && periodo.desde.slice(0, 4) !== periodo.hasta.slice(0, 4);
  return cierres
    .flatMap((c) => barrasDe(c, conAnio))
    .sort((a, b) => Math.abs(b.montoCentavos) - Math.abs(a.montoCentavos))
    .slice(0, MAXIMO_DE_DIFERENCIAS)
    .sort((a, b) => a.clave.localeCompare(b.clave))
    .map(({ nombre, montoCentavos }) => ({ nombre, montoCentavos }));
}
