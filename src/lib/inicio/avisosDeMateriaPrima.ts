import type { Aviso } from './avisos';
import {
  DIFERENCIA_ENTRE_PROVEEDORES,
  SUBA_FUERTE,
  type CasosDeMateriaPrima,
  type Desactivado,
  type Diferencia,
  type InsumoAvisable,
  type Suba,
} from './casosDeMateriaPrima';

type SeccionDeAviso = 'materia-prima';

const LISTA = '/admin/materia-prima';
const fichaDe = (id: string) => `${LISTA}/${id}`;
// Una preparación se arregla en Costos: su ficha de Materia prima no tiene dónde (pedido 243).
type Arreglable = Pick<InsumoAvisable, 'id' | 'esPreparacion'>;
const dondeSeArregla = ({ id, esPreparacion }: Arreglable) =>
  esPreparacion ? `/admin/costos/preparaciones/${id}` : fichaDe(id);
const accionDe = ({ esPreparacion }: Arreglable) =>
  esPreparacion ? 'Ver preparación' : 'Ver insumo';
const MOSTRADOS = 2;

/** Los primeros dos por nombre y cuantos mas quedan: el detalle tiene que entrar en una linea. */
function algunos(nombres: string[]): string {
  const resto = nombres.length - MOSTRADOS;
  const lista = nombres.slice(0, MOSTRADOS).join(' · ');
  return resto > 0 ? `${lista} y ${resto} más` : lista;
}

const enRecetas = (n: number) => `${n} ${n === 1 ? 'receta' : 'recetas'}`;

function deSinPrecio(casos: InsumoAvisable[]): Aviso[] {
  const [primero] = casos;
  if (!primero) return [];
  if (casos.length === 1) {
    const texto = `${primero.nombre} está en tus recetas y no tiene ${primero.esPreparacion ? 'costo' : 'precio'}.`;
    const detalle = primero.esPreparacion
      ? 'A alguno de sus insumos le falta el precio.'
      : 'Los productos que lo usan no tienen costo.';
    return [{ texto, enlace: dondeSeArregla(primero), detalle, accion: accionDe(primero) }];
  }
  const texto = `${casos.length} insumos de tus recetas no tienen precio.`;
  const detalle = `${algunos(casos.map((i) => i.nombre))}. Los productos que los usan no tienen costo.`;
  return [{ texto, enlace: `${LISTA}?sin_precio=1`, detalle, accion: 'Ver insumos' }];
}

function deSubas(casos: Suba[]): Aviso[] {
  const [primera] = casos;
  if (!primera) return [];
  if (casos.length === 1) {
    const texto = `${primera.nombre} subió ${primera.porcentaje} % en la última compra.`;
    const detalle = 'Costos ya calcula con el precio nuevo: revisá cómo quedaron tus precios.';
    return [{ texto, enlace: fichaDe(primera.id), detalle, accion: 'Ver insumo' }];
  }
  const texto = `${casos.length} insumos subieron ${SUBA_FUERTE} % o más en su última compra.`;
  const detalle = `${algunos(casos.map((s) => `${s.nombre} (${s.porcentaje} %)`))}.`;
  return [{ texto, enlace: LISTA, detalle, accion: 'Ver insumos' }];
}

function deDesactivados(casos: Desactivado[]): Aviso[] {
  const [primero] = casos;
  if (!primero) return [];
  if (casos.length === 1) {
    const texto = `${primero.nombre} está desactivado y sigue en ${enRecetas(primero.recetas)}.`;
    const detalle = 'Cambiá esas recetas o volvé a activarlo.';
    return [{ texto, enlace: dondeSeArregla(primero), detalle, accion: accionDe(primero) }];
  }
  const texto = `${casos.length} insumos desactivados siguen en recetas.`;
  const detalle = `${algunos(casos.map((d) => `${d.nombre} (${enRecetas(d.recetas)})`))}.`;
  return [{ texto, enlace: `${LISTA}?desactivados=1`, detalle, accion: 'Ver insumos' }];
}

function deDiferencias(casos: Diferencia[]): Aviso[] {
  const [d] = casos;
  if (!d) return [];
  if (casos.length === 1) {
    const texto = `${d.nombre} te sale ${d.porcentaje} % más con ${d.caro} que con ${d.barato}.`;
    const detalle = 'En el mismo tamaño de envase: compará los precios en la ficha del insumo.';
    return [{ texto, enlace: fichaDe(d.id), detalle, accion: 'Comparar precios' }];
  }
  const texto = `${casos.length} insumos tienen ${DIFERENCIA_ENTRE_PROVEEDORES} % o más de diferencia entre proveedores.`;
  const detalle = `${algunos(casos.map((c) => `${c.nombre} (${c.porcentaje} %)`))}.`;
  return [{ texto, enlace: LISTA, detalle, accion: 'Ver insumos' }];
}

/** El aviso suma sus casos al numero de su seccion en la barra lateral, como los de Gastos. */
const sumando = (seccion: SeccionDeAviso, casos: unknown[], avisos: Aviso[]): Aviso[] =>
  avisos.map((aviso) => ({ ...aviso, seccion, cantidad: casos.length }));

/** Los avisos de Materia prima (pedido 120): uno por tipo, para que entren en la tarjeta. */
export function avisosDeMateriaPrima(casos?: CasosDeMateriaPrima): Aviso[] {
  if (!casos) return [];
  const { sinPrecio, subas, desactivados, diferencias } = casos;
  return [
    ...sumando('materia-prima', sinPrecio, deSinPrecio(sinPrecio)),
    ...sumando('materia-prima', subas, deSubas(subas)),
    ...sumando('materia-prima', desactivados, deDesactivados(desactivados)),
    ...sumando('materia-prima', diferencias, deDiferencias(diferencias)),
  ];
}
