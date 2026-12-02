import { diasDe, sumarDias, type Periodo } from './periodos';

export type Escala = 'dia' | 'mes';
export type Punto = { clave: string; montoCentavos: number; cantidad: number };
/** Un punto del gráfico; monto y cantidad son null en lo que todavía no llegó. */
export type PuntoDeLaSerie = {
  etiqueta: string;
  montoCentavos: number | null;
  cantidad: number | null;
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const escalaDe = (periodo: Periodo): Escala => (diasDe(periodo) <= 62 ? 'dia' : 'mes');

/** Por dia quedan como estan; por mes se suman los dias de cada mes. */
export function agrupar(puntos: Punto[], escala: Escala): Punto[] {
  if (escala === 'dia') return puntos;
  const meses = new Map<string, Punto>();
  for (const p of puntos) {
    const clave = p.clave.slice(0, 7);
    const previo = meses.get(clave) ?? { clave, montoCentavos: 0, cantidad: 0 };
    meses.set(clave, {
      clave,
      montoCentavos: previo.montoCentavos + p.montoCentavos,
      cantidad: previo.cantidad + p.cantidad,
    });
  }
  return [...meses.values()];
}

function mesSiguiente(mes: string): string {
  const [anio, numero] = mes.split('-').map(Number) as [number, number];
  return numero === 12 ? `${anio + 1}-01` : `${anio}-${String(numero + 1).padStart(2, '0')}`;
}

function siguiente(clave: string, escala: Escala): string {
  return escala === 'dia' ? sumarDias(clave, 1) : mesSiguiente(clave);
}

/** Cada dia o cada mes del periodo, en orden. */
export function clavesDe(periodo: Periodo, escala: Escala): string[] {
  const largo = escala === 'dia' ? 10 : 7;
  const ultima = periodo.hasta.slice(0, largo);
  const claves: string[] = [];
  for (let c = periodo.desde.slice(0, largo); c <= ultima; c = siguiente(c, escala)) {
    claves.push(c);
  }
  return claves;
}

export function etiquetaDe(clave: string, escala: Escala): string {
  if (escala === 'dia') return `${clave.slice(8, 10)}/${clave.slice(5, 7)}`;
  return `${MESES[Number(clave.slice(5, 7)) - 1]} ${clave.slice(0, 4)}`;
}

export const tituloDelGrafico = (escala: Escala) => (escala === 'dia' ? 'Día a día' : 'Mes a mes');

/** Cada día o mes del período hasta hoy, con cero donde no hubo nada: la tabla igual que el gráfico. */
export function completarPeriodo(
  puntos: Punto[],
  periodo: Periodo,
  escala: Escala,
  hoy: string,
): Punto[] {
  const hay = new Map(agrupar(puntos, escala).map((p) => [p.clave, p]));
  return clavesDe(periodo, escala)
    .filter((clave) => yaPaso(clave, hoy))
    .map((clave) => hay.get(clave) ?? { clave, montoCentavos: 0, cantidad: 0 });
}

// Un dia o un mes que todavia no llego no vendio cero: no tiene punto.
const yaPaso = (clave: string, hoy: string | undefined) =>
  !hoy || clave <= hoy.slice(0, clave.length);

/**
 * Los puntos del gráfico: cada día o mes del período, con cero donde no hubo nada. Con hoy, lo
 * que viene después queda sin punto.
 */
export function serieDelPeriodo(
  periodo: Periodo,
  puntos: Punto[],
  escala: Escala,
  hoy?: string,
): PuntoDeLaSerie[] {
  const hay = new Map(agrupar(puntos, escala).map((p) => [p.clave, p]));
  return clavesDe(periodo, escala).map((clave) => {
    const paso = yaPaso(clave, hoy);
    return {
      etiqueta: etiquetaDe(clave, escala),
      montoCentavos: paso ? (hay.get(clave)?.montoCentavos ?? 0) : null,
      cantidad: paso ? (hay.get(clave)?.cantidad ?? 0) : null,
    };
  });
}
