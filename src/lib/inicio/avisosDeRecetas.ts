import type { Aviso } from './avisos';
import {
  CAMBIO_FUERTE,
  GRAMOS_DE_RINDE_SOSPECHOSO,
  type CambioFuerte,
  type CantidadRara,
  type CasosDeRecetas,
  type RindeSospechoso,
  type UnidadDeUso,
} from './casosDeRecetas';

// Los avisos de Costos que detectan errores de carga en las recetas (pedido 141). Suman en Costos.
const COSTOS = '/admin/costos';
const deReceta = (id: string) => `${COSTOS}/productos/${id}`;
const MOSTRADOS = 2;
const numero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
const SIGLA: Record<UnidadDeUso, string> = { g: 'g', ml: 'ml', unidad: 'unidades' };
const conUnidad = (cantidad: number, unidad: UnidadDeUso) =>
  `${numero.format(cantidad)} ${SIGLA[unidad]}`;

function algunos(nombres: string[]): string {
  const resto = nombres.length - MOSTRADOS;
  const lista = nombres.slice(0, MOSTRADOS).join(', ');
  return resto > 0 ? `${lista} y ${resto} más` : lista;
}

const aviso = (texto: string, enlace: string, detalle: string, accion: string): Aviso => ({
  texto,
  enlace,
  detalle,
  accion,
  seccion: 'costos',
});

function deCantidades(casos: CantidadRara[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length === 1) {
    const habitual = conUnidad(Math.round(c.habitual * 100) / 100, c.unidad);
    const texto = `${c.producto} lleva ${conUnidad(c.cantidad, c.unidad)} de ${c.insumo}: en tus otras recetas, alrededor de ${habitual}.`;
    const detalle = 'Revisá la cantidad: puede ser un kilo cargado como gramo.';
    return [aviso(texto, deReceta(c.productoId), detalle, 'Ver la receta')];
  }
  const texto = `${casos.length} cantidades de tus recetas parecen mal cargadas.`;
  const detalle = `${algunos(casos.map((r) => `${r.producto} · ${r.insumo}`))}.`;
  return [aviso(texto, COSTOS, detalle, 'Ver costos')];
}

function deRindes(casos: RindeSospechoso[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  const detalleDeUno =
    '¿Falta poner cuánto rinde? Con rinde 1, todo lo que lleva es el costo de uno.';
  if (casos.length === 1) {
    const texto = `La receta de ${c.producto} rinde 1 y lleva ${conUnidad(c.gramos, 'g')} de insumos.`;
    return [aviso(texto, deReceta(c.productoId), detalleDeUno, 'Ver la receta')];
  }
  const kilo = conUnidad(GRAMOS_DE_RINDE_SOSPECHOSO, 'g');
  const texto = `${casos.length} recetas rinden 1 y llevan ${kilo} o más de insumos.`;
  const detalle = `${algunos(casos.map((r) => r.producto))}. ¿Falta poner cuánto rinden?`;
  return [aviso(texto, COSTOS, detalle, 'Ver costos')];
}

const masOMenos = (porcentaje: number) =>
  `${numero.format(Math.abs(porcentaje))} % ${porcentaje > 0 ? 'más' : 'menos'}`;

function deCambios(casos: CambioFuerte[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  const comoSale = 'Si está bien, guardala de nuevo sin cambios y deja de avisar.';
  if (casos.length === 1) {
    const texto = `Cambiaste la receta de ${c.producto} y ahora cuesta ${masOMenos(c.porcentaje)}.`;
    return [
      aviso(texto, deReceta(c.productoId), `Revisá que esté bien. ${comoSale}`, 'Ver la receta'),
    ];
  }
  const texto = `${casos.length} recetas cambiaron su costo ${CAMBIO_FUERTE} % o más esta semana.`;
  const cada = casos.map((r) => `${r.producto} (${masOMenos(r.porcentaje)})`);
  return [aviso(texto, COSTOS, `${algunos(cada)}. ${comoSale}`, 'Ver costos')];
}

const sumando = (casos: unknown[], avisos: Aviso[]): Aviso[] =>
  avisos.map((a) => ({ ...a, cantidad: casos.length }));

/** Uno por tipo, para que entren en la tarjeta. */
export function avisosDeRecetas(casos?: CasosDeRecetas): Aviso[] {
  if (!casos) return [];
  const { cantidadesRaras, rindesSospechosos, cambiosFuertes } = casos;
  return [
    ...sumando(cantidadesRaras, deCantidades(cantidadesRaras)),
    ...sumando(rindesSospechosos, deRindes(rindesSospechosos)),
    ...sumando(cambiosFuertes, deCambios(cambiosFuertes)),
  ];
}

/** Cuanto le suman a Costos en la barra lateral. */
export function numeroDeRecetas(casos?: CasosDeRecetas): number {
  return avisosDeRecetas(casos).reduce((suma, a) => suma + (a.cantidad ?? 0), 0);
}
