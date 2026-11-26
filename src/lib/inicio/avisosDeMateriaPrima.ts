import type { Aviso } from './avisos';
import {
  DIAS_DE_PEDIDO,
  DIFERENCIA_ENTRE_PROVEEDORES,
  SUBA_FUERTE,
  type Atrasado,
  type CasosDeMateriaPrima,
  type Desactivado,
  type Diferencia,
  type InsumoAvisable,
  type Suba,
} from './casosDeMateriaPrima';

type SeccionDeAviso = 'materia-prima' | 'proveedores';

const LISTA = '/admin/materia-prima';
const fichaDe = (id: string) => `${LISTA}/${id}`;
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
    const texto = `${primero.nombre} está en tus recetas y no tiene precio.`;
    const detalle = 'Los productos que lo usan no tienen costo.';
    return [{ texto, enlace: fichaDe(primero.id), detalle, accion: 'Ver insumo' }];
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
    return [{ texto, enlace: fichaDe(primero.id), detalle, accion: 'Ver insumo' }];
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

const enSemanas = (dias: number) => (dias === 7 ? '1 semana' : `${dias} días`);

const enDias = (p: Atrasado) => `${p.proveedor} (${p.dias} días)`;

function dePedidos(casos: Atrasado[]): Aviso[] {
  const [primero] = casos;
  if (!primero) return [];
  const unProveedor = casos.every((p) => p.proveedorId === primero.proveedorId);
  const enlace = unProveedor ? `/admin/proveedores/${primero.proveedorId}` : '/admin/proveedores';
  const uno = casos.length === 1;
  const texto = uno
    ? `El pedido a ${primero.proveedor} lleva ${primero.dias} días sin recibir.`
    : `${casos.length} pedidos llevan ${enSemanas(DIAS_DE_PEDIDO)} o más sin recibir.`;
  const detalle = uno
    ? 'Si ya llegó, tocá Recibir; si no va a llegar, anulalo.'
    : `${algunos(casos.map(enDias))}.`;
  return [{ texto, enlace, detalle, accion: uno ? 'Ver el pedido' : 'Ver pedidos' }];
}

/** El aviso suma sus casos al numero de su seccion en la barra lateral, como los de Gastos. */
const sumando = (seccion: SeccionDeAviso, casos: unknown[], avisos: Aviso[]): Aviso[] =>
  avisos.map((aviso) => ({ ...aviso, seccion, cantidad: casos.length }));

/** Los avisos de Materia prima (pedido 120): uno por tipo, para que entren en la tarjeta. */
export function avisosDeMateriaPrima(casos?: CasosDeMateriaPrima): Aviso[] {
  if (!casos) return [];
  const { sinPrecio, subas, desactivados, diferencias, atrasados } = casos;
  return [
    ...sumando('materia-prima', sinPrecio, deSinPrecio(sinPrecio)),
    ...sumando('materia-prima', subas, deSubas(subas)),
    ...sumando('materia-prima', desactivados, deDesactivados(desactivados)),
    ...sumando('materia-prima', diferencias, deDiferencias(diferencias)),
    ...sumando('proveedores', atrasados, dePedidos(atrasados)),
  ];
}

/** Cuanto le suma Materia prima a cada seccion de la barra lateral: lo mismo que sus avisos. */
export function numerosDeMateriaPrima(casos: CasosDeMateriaPrima): Record<SeccionDeAviso, number> {
  const numeros = { 'materia-prima': 0, proveedores: 0 };
  for (const { seccion, cantidad } of avisosDeMateriaPrima(casos)) {
    numeros[seccion as SeccionDeAviso] += cantidad ?? 0;
  }
  return numeros;
}
