import { formatearPesos } from '../plata';
import { numeroDePagina, unValor } from '../usuarios/presentacion';
import type { FilaDeProveedor, FiltrosDeProveedores } from './consultas';

// La busqueda va tal cual: las comas y los puntos son parte de un nombre. La consulta escapa
// los comodines.
function busquedaDe(texto: string | undefined): string | null {
  const limpio = (texto ?? '').trim().slice(0, 100);
  return limpio === '' ? null : limpio;
}

export type ParametrosDeProveedores = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idDe = (texto: string | undefined) => (texto && UUID.test(texto) ? texto : null);

/** Los filtros de la lista, leidos de la URL: asi se pueden compartir y volver atras. */
export function filtrosDeProveedores(parametros: ParametrosDeProveedores): FiltrosDeProveedores {
  return {
    busqueda: busquedaDe(unValor(parametros.q)),
    desactivados: unValor(parametros.desactivados) === '1',
    pagina: numeroDePagina(unValor(parametros.pagina)),
    insumo: idDe(unValor(parametros.insumo)),
  };
}

export function enlaceDeProveedores(filtros: FiltrosDeProveedores) {
  const { busqueda, desactivados, pagina, insumo } = filtros;
  const parametros = new URLSearchParams();
  if (busqueda) parametros.set('q', busqueda);
  if (desactivados) parametros.set('desactivados', '1');
  if (insumo) parametros.set('insumo', insumo);
  if (pagina > 1) parametros.set('pagina', String(pagina));
  const texto = parametros.toString();
  return texto ? `/admin/proveedores?${texto}` : '/admin/proveedores';
}

export type FilaConPagado = FilaDeProveedor & { pagadoCentavos: number; porPagarCentavos: number };

/** Cada proveedor con lo pagado en el mes y lo que se le debe; sin nada, cero. */
export function filasConPagado(
  filas: FilaDeProveedor[],
  pagado: Map<string, number>,
  porPagar: Map<string, number> = new Map(),
): FilaConPagado[] {
  return filas.map((fila) => ({
    ...fila,
    pagadoCentavos: pagado.get(fila.id) ?? 0,
    porPagarCentavos: porPagar.get(fila.id) ?? 0,
  }));
}

/** Desactivar no cancela lo que se le debe: el aviso lo dice antes. */
export function textoDePorPagar(centavos: number): string | null {
  if (centavos === 0) return null;
  return `Tiene ${formatearPesos(centavos)} por pagar. Si lo desactivás, sigue en Próximos pagos hasta que lo pagues.`;
}

/** Que dice la lista vacia, segun por que esta vacia. */
export function vacioDeProveedores({ busqueda, desactivados, insumo }: FiltrosDeProveedores) {
  if (busqueda || insumo) {
    return {
      titulo: 'No se encontraron proveedores',
      texto: 'No hay registros que coincidan con tu búsqueda.',
    };
  }
  if (desactivados) {
    return {
      titulo: 'No hay proveedores desactivados',
      texto: 'Los que desactives van a aparecer acá.',
    };
  }
  return { titulo: 'Todavía no hay proveedores', texto: 'Cargá el primero con Nuevo proveedor.' };
}

const suma = (montos: Map<string, number>) => [...montos.values()].reduce((t, m) => t + m, 0);

/** Lo pagado a todos en el mes, lo que se les debe y a cuántos se les debe algo. */
export function totalesDeProveedores(pagado: Map<string, number>, porPagar: Map<string, number>) {
  return {
    pagadoCentavos: suma(pagado),
    porPagarCentavos: suma(porPagar),
    conDeuda: [...porPagar.values()].filter((monto) => monto > 0).length,
  };
}
