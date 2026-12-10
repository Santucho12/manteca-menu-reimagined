import { textoDelPorcentaje } from '../costos/calculo';
import { formatearPesos } from '../plata';
import type { Aviso } from './avisos';
import type { CasosDeMenu, PocoMargen, PrecioRaro, SinMedida } from './casosDeMenu';

type Seccion = 'menu' | 'costos';
type Nombrado = { id: string; nombre: string };

const MENU = '/admin/menu';
const deProducto = (id: string) => `${MENU}/productos/${id}`;
const deCategoria = (id: string) => `${MENU}/categorias/${id}`;
const enCostos = (id: string) => `/admin/costos/productos/${id}`;
const MOSTRADOS = 2;

/** Los primeros dos por nombre y cuantos mas quedan: el detalle tiene que entrar en una linea. */
function algunos(nombres: string[], entre = ', '): string {
  const resto = nombres.length - MOSTRADOS;
  const lista = nombres.slice(0, MOSTRADOS).join(entre);
  return resto > 0 ? `${lista} y ${resto} más` : lista;
}

const aviso = (texto: string, enlace: string, detalle: string, accion: string) => ({
  texto,
  enlace,
  detalle,
  accion,
});

function deSinMedida(casos: SinMedida[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length === 1) {
    const texto = `En ${c.categoria}, «${c.forma}» no dice cuánto trae.`;
    const detalle = 'Sin eso, Costos no puede calcular lo que cuesta.';
    return [aviso(texto, deCategoria(c.categoriaId), detalle, 'Cargar la medida')];
  }
  const texto = `${casos.length} formas de venta no dicen cuánto traen.`;
  const detalle = `${algunos(casos.map((f) => `${f.categoria} · ${f.forma}`))}.`;
  return [aviso(texto, MENU, detalle, 'Ver el Menú')];
}

function deSinReceta(casos: Nombrado[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length === 1) {
    const detalle = 'Sin receta no tiene costo.';
    return [aviso(`${c.nombre} no tiene receta.`, enCostos(c.id), detalle, 'Cargar receta')];
  }
  const texto = `${casos.length} productos no tienen receta.`;
  const detalle = `${algunos(casos.map((p) => p.nombre))}. Sin receta no tienen costo.`;
  return [aviso(texto, '/admin/costos?filtro=sin_costo', detalle, 'Ver costos')];
}

function dePocoMargen(casos: PocoMargen[], objetivo: number): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  const tuObjetivo = `menos que tu objetivo de ${textoDelPorcentaje(objetivo)}`;
  if (casos.length === 1) {
    const texto = `${c.nombre} es de lo que más vendés y tiene un recargo de ${textoDelPorcentaje(c.porcentaje)}, ${tuObjetivo}.`;
    const detalle = 'Revisá su precio o su receta en Costos.';
    return [aviso(texto, enCostos(c.id), detalle, 'Ver el costo')];
  }
  const texto = `${casos.length} de tus más vendidos tienen un recargo ${tuObjetivo.replace('menos', 'menor')}.`;
  const cada = casos.map((p) => `${p.nombre} (${textoDelPorcentaje(p.porcentaje)})`);
  return [aviso(texto, '/admin/costos', `${algunos(cada)}.`, 'Ver costos')];
}

function deSinPrecio(casos: Nombrado[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length === 1) {
    const detalle = 'Cargale el precio o ocultalo de la carta.';
    const texto = `${c.nombre} está en la carta sin precio.`;
    return [aviso(texto, deProducto(c.id), detalle, 'Ver el producto')];
  }
  const texto = `${casos.length} productos de la carta no tienen precio.`;
  return [aviso(texto, MENU, `${algunos(casos.map((p) => p.nombre))}.`, 'Ver el Menú')];
}

function deRaros(casos: PrecioRaro[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length === 1) {
    const texto = `Revisá el precio de ${c.nombre} (${c.forma}): ${formatearPesos(c.precio)}.`;
    const detalle = `Lo normal en su categoría es ${formatearPesos(c.normal)}.`;
    return [aviso(texto, deProducto(c.id), detalle, 'Ver el producto')];
  }
  const texto = `${casos.length} precios parecen mal cargados.`;
  const cada = casos.map((p) => `${p.nombre} (${p.forma}): ${formatearPesos(p.precio)}`);
  return [aviso(texto, MENU, `${algunos(cada, ' · ')}.`, 'Ver el Menú')];
}

function deVacias(casos: Nombrado[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length === 1) {
    const texto = `La categoría ${c.nombre} está visible y no tiene productos para mostrar.`;
    const detalle = 'Sumale un producto o ocultala.';
    return [aviso(texto, deCategoria(c.id), detalle, 'Ver la categoría')];
  }
  const texto = `${casos.length} categorías visibles no tienen productos para mostrar.`;
  const detalle = `${algunos(casos.map((k) => k.nombre))}.`;
  return [aviso(texto, MENU, detalle, 'Ver el Menú')];
}

/** El aviso suma sus casos al numero de la seccion donde se resuelve, en la barra lateral. */
const sumando = (seccion: Seccion, casos: unknown[], avisos: Aviso[]): Aviso[] =>
  avisos.map((a) => ({ ...a, seccion, cantidad: casos.length }));

/** Los avisos del Menu (pedido 121): uno por tipo, para que entren en la tarjeta. */
export function avisosDeMenu(casos?: CasosDeMenu): Aviso[] {
  if (!casos) return [];
  const { sinMedida, sinReceta, pocoMargen, sinPrecio, raros, vacias, objetivo } = casos;
  return [
    ...sumando('costos', sinReceta, deSinReceta(sinReceta)),
    ...sumando('costos', pocoMargen, dePocoMargen(pocoMargen, objetivo)),
    ...sumando('menu', sinMedida, deSinMedida(sinMedida)),
    ...sumando('menu', sinPrecio, deSinPrecio(sinPrecio)),
    ...sumando('menu', raros, deRaros(raros)),
    ...sumando('menu', vacias, deVacias(vacias)),
  ];
}

/** Cuanto le suman estos avisos a cada seccion de la barra lateral. */
export function numerosDeMenu(casos: CasosDeMenu): Record<Seccion, number> {
  const numeros = { menu: 0, costos: 0 };
  for (const { seccion, cantidad } of avisosDeMenu(casos)) {
    numeros[seccion as Seccion] += cantidad ?? 0;
  }
  return numeros;
}
