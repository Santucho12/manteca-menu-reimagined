import { numeroDePagina, unValor } from '../usuarios/presentacion';
import type { FiltrosDeInsumos } from './consultas';
import type { UnidadDeUso } from './costo';
import { contenidoDeTexto } from './esquemas';

const UNIDADES: Record<UnidadDeUso, { texto: string; enElContenido: string }> = {
  g: { texto: 'Gramos', enElContenido: 'gramos' },
  ml: { texto: 'Mililitros', enElContenido: 'mililitros' },
  unidad: { texto: 'Unidades', enElContenido: 'unidades' },
};

export const OPCIONES_DE_UNIDAD = (Object.keys(UNIDADES) as UnidadDeUso[]).map((valor) => ({
  valor,
  texto: UNIDADES[valor].texto,
}));

export const textoDeUnidad = (unidad: UnidadDeUso) => UNIDADES[unidad].texto;

/** La línea gris de un insumo en el celular: «Gramos · en 1 receta». */
export const detalleDelInsumo = (fila: { unidad_de_uso: UnidadDeUso; recetas: number }) =>
  `${textoDeUnidad(fila.unidad_de_uso)} · en ${fila.recetas} ${fila.recetas === 1 ? 'receta' : 'recetas'}`;

/** El contenido se escribe en la unidad del insumo: la bolsa de 25 kg trae 25.000 gramos. */
export const etiquetaDelContenido = (unidad: UnidadDeUso) =>
  `Cuánto trae, en ${UNIDADES[unidad].enElContenido}`;

// Lo que pidio Santiago (2026-11-24): al escribir en gramos, ver a cuantos kilos equivale.
const MAYORES: Partial<Record<UnidadDeUso, { regla: string; una: string; varias: string }>> = {
  g: { regla: '1 kg = 1.000 g', una: 'kg', varias: 'kg' },
  ml: { regla: '1 litro = 1.000 ml', una: 'litro', varias: 'litros' },
};

/** Ayuda del contenido: "Son 25 kg" si ya pasa de mil; si no, cuanto es un kilo o un litro. */
export function equivalenciaDelContenido(escrito: string, unidad: UnidadDeUso) {
  const mayor = MAYORES[unidad];
  if (!mayor) return undefined;
  const valor = contenidoDeTexto(escrito);
  if (valor === undefined || valor < 1000) return mayor.regla;
  const cantidad = valor / 1000;
  const texto = cantidad.toLocaleString('es-AR', { maximumFractionDigits: 3 });
  return `Son ${texto} ${cantidad === 1 ? mayor.una : mayor.varias}`;
}

export type ParametrosDeInsumos = Record<string, string | string[] | undefined>;

function busquedaDe(texto: string | undefined): string | null {
  const limpio = (texto ?? '').trim().slice(0, 100);
  return limpio === '' ? null : limpio;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idDe = (texto: string | undefined) => (texto && UUID.test(texto) ? texto : null);

/** Los filtros de la lista, leidos de la URL: asi se pueden compartir y volver atras. */
export function filtrosDeInsumos(parametros: ParametrosDeInsumos): FiltrosDeInsumos {
  const sinPrecio = unValor(parametros.sin_precio) === '1';
  return {
    ...(sinPrecio ? { sinPrecio } : {}),
    busqueda: busquedaDe(unValor(parametros.q)),
    desactivados: unValor(parametros.desactivados) === '1',
    pagina: numeroDePagina(unValor(parametros.pagina)),
    proveedor: idDe(unValor(parametros.proveedor)),
  };
}

export function enlaceDeInsumos(filtros: FiltrosDeInsumos) {
  const { busqueda, desactivados, pagina, proveedor, sinPrecio } = filtros;
  const parametros = new URLSearchParams();
  if (sinPrecio) parametros.set('sin_precio', '1');
  if (busqueda) parametros.set('q', busqueda);
  if (desactivados) parametros.set('desactivados', '1');
  if (proveedor) parametros.set('proveedor', proveedor);
  if (pagina > 1) parametros.set('pagina', String(pagina));
  const texto = parametros.toString();
  return texto ? `/admin/materia-prima?${texto}` : '/admin/materia-prima';
}

const SIN_COINCIDENCIAS = {
  titulo: 'No se encontraron insumos',
  texto: 'No hay registros que coincidan con tu búsqueda.',
};
const NINGUN_PRECIO_FALTA = {
  titulo: 'No falta ningún precio',
  texto: 'Todos los insumos que usás en recetas tienen precio.',
};
const SIN_DESACTIVADOS = {
  titulo: 'No hay insumos desactivados',
  texto: 'Los que desactives van a aparecer acá.',
};
const SIN_INSUMOS = {
  titulo: 'Todavía no hay insumos',
  texto: 'Cargá el primero con Nuevo insumo.',
};

/** Que dice la lista vacia, segun por que esta vacia. */
export function vacioDeInsumos(filtros: FiltrosDeInsumos) {
  const { busqueda, desactivados, proveedor, sinPrecio } = filtros;
  if (busqueda || proveedor) return SIN_COINCIDENCIAS;
  if (sinPrecio) return NINGUN_PRECIO_FALTA;
  return desactivados ? SIN_DESACTIVADOS : SIN_INSUMOS;
}
