import { textosDeControles, type ResultadoDeControl } from '../caja/controles';
import { textoDeDiferenciaDeMedio, type DiferenciaDeMedio } from '../caja/diferencias';
import { formatearPesos } from '../plata';

const MAXIMO = 2;
// '2026-11-20' -> '20/11'
const diaYMes = (dia: string) => dia.slice(5).split('-').reverse().join('/');
const yMas = (n: number) => (n > MAXIMO ? ` y ${n - MAXIMO} más` : '');

type CierreParaDetalle = {
  fecha: string;
  persona: string;
  diferencias: DiferenciaDeMedio[];
  controles?: ResultadoDeControl[];
};

/** Cada cierre con diferencia: el día, quién lo cargó y qué medio o tipo de venta no dio. */
export function detalleDeCierres(filas: CierreParaDetalle[]): string {
  const partes = filas.slice(0, MAXIMO).map((f) => {
    const medios = f.diferencias.map(textoDeDiferenciaDeMedio);
    const textos = [...medios, ...textosDeControles(f.controles ?? [])].join('; ');
    return `${diaYMes(f.fecha)}, de ${f.persona}: ${textos}.`;
  });
  return `${partes.join(' ')}${yMas(filas.length)}`;
}

export function detalleDeGastos(totalCentavos: number, desde: string | null): string {
  const suman = `Suman ${formatearPesos(totalCentavos)}.`;
  return desde ? `${suman} El más viejo es del ${diaYMes(desde)}.` : suman;
}

type PagoParaDetalle = { nombre: string; fecha: string; montoCentavos: number };

/** Los pagos vencidos, del más viejo, con su monto; si no hay vencidos, el próximo a vencer. */
export function detalleDePagos(items: PagoParaDetalle[], hoy: string): string {
  const vencidos = items
    .filter((p) => p.fecha < hoy)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const lista = vencidos.length > 0 ? vencidos : items;
  const verbo = vencidos.length > 0 ? 'venció' : 'vence';
  const partes = lista
    .slice(0, MAXIMO)
    .map(
      (p) => `${p.nombre}: ${formatearPesos(p.montoCentavos)}, ${verbo} el ${diaYMes(p.fecha)}.`,
    );
  return `${partes.join(' ')}${yMas(lista.length)}`;
}

export function detalleDeVentas(v: { descontadoCentavos: number; motivos: string[] }) {
  const motivos = v.motivos.slice(0, MAXIMO).map((m) => `«${m}»`);
  return {
    descuentos: `Se descontó ${formatearPesos(v.descontadoCentavos)} en total.`,
    editadas: motivos.length > 0 ? `Motivo: ${motivos.join(', ')}.` : undefined,
  };
}

export function detalleDePendientes(nombres: string[]): string {
  const vistos = nombres.slice(0, MAXIMO).join(', ');
  return `${vistos}${yMas(nombres.length)}.`;
}

type FondoParaDetalle = { fecha: string; persona: string; diferenciaCentavos: number };

/** Cada cierre que arrancó con otro fondo: el día, quién lo cargó y cuánto de más o de menos. */
export function detalleDeFondos(filas: FondoParaDetalle[]): string {
  const partes = filas.slice(0, MAXIMO).map((f) => {
    const cuanto = formatearPesos(Math.abs(f.diferenciaCentavos));
    const sentido = f.diferenciaCentavos < 0 ? 'menos' : 'más';
    return `${diaYMes(f.fecha)}, de ${f.persona}: arrancó con ${cuanto} ${sentido}.`;
  });
  return `${partes.join(' ')}${yMas(filas.length)}`;
}
