import { fechaParaMostrar } from '../gastos/pantalla';
import { etiquetaDe, type Escala, type Punto } from './agrupar';
import { ticketPromedio } from './ventas';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// Se lee el día de la semana en UTC al mediodía: no depende de la zona de quien mira.
const diaDeLaSemana = (dia: string) => DIAS[new Date(`${dia}T12:00:00Z`).getUTCDay()]!;

/** Un renglón de la tabla Por día o Por mes, con lo que hace falta para pintarlo. */
export type FilaDelPeriodo = Punto & {
  texto: string;
  /** El día de la semana; por mes, nada. */
  detalle: string | null;
  ticketCentavos: number | null;
  /** Lo vendido contra el día o el mes que más vendió, de 0 a 100. */
  barra: number;
  /** El día o el mes que más vendió, si hubo más de uno con algo. */
  mejor: boolean;
  sinMovimiento: boolean;
  /** Su ticket quedó arriba del ticket del período entero. */
  ticketArriba: boolean;
};

const sumar = (puntos: Punto[], de: (p: Punto) => number) => puntos.reduce((s, p) => s + de(p), 0);

function referencias(puntos: Punto[]) {
  const maximo = Math.max(0, ...puntos.map((p) => p.montoCentavos));
  const conAlgo = puntos.filter((p) => p.montoCentavos > 0).length;
  const ticket = ticketPromedio(
    sumar(puntos, (p) => p.montoCentavos),
    sumar(puntos, (p) => p.cantidad),
  );
  const mejor = conAlgo > 1 ? puntos.find((p) => p.montoCentavos === maximo)?.clave : undefined;
  return { maximo, ticket, mejor };
}

/** Cada día o mes del período, con su ticket, su barra y sus marcas. */
export function filasDelPeriodo(puntos: Punto[], escala: Escala): FilaDelPeriodo[] {
  const { maximo, ticket, mejor } = referencias(puntos);
  return puntos.map((p) => {
    const ticketCentavos = p.cantidad ? ticketPromedio(p.montoCentavos, p.cantidad) : null;
    return {
      ...p,
      texto: escala === 'dia' ? fechaParaMostrar(p.clave) : etiquetaDe(p.clave, escala),
      detalle: escala === 'dia' ? diaDeLaSemana(p.clave) : null,
      ticketCentavos,
      barra: maximo ? Math.round((p.montoCentavos * 100) / maximo) : 0,
      mejor: p.clave === mejor,
      sinMovimiento: p.montoCentavos === 0,
      ticketArriba: ticketCentavos !== null && ticket !== null && ticketCentavos > ticket,
    };
  });
}
