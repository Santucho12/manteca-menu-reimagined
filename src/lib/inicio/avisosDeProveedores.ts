import { enlaceDeLaCompra } from '../compras/destino';
import { formatearPesos } from '../plata';
import type { Aviso } from './avisos';
import type {
  ATuFavor,
  CasosDeProveedores,
  Deudor,
  Faltante,
  PagoRaro,
  PosibleDoble,
} from './casosDeProveedores';

const PROVEEDORES = '/admin/proveedores';
const fichaDe = (id: string) => `${PROVEEDORES}/${id}`;
const gastoDe = (id: string) => `/admin/gastos/${id}`;
// Gastos abre en el mes de hoy: con pagos del anterior, no se verían (pedido 243).
const gastosDelMesDe = (casos: { fecha: string }[]) => {
  const [masNuevo] = casos.map((c) => c.fecha.slice(0, 7)).sort((a, b) => b.localeCompare(a));
  return `/admin/gastos?mes=${masNuevo}`;
};
const MOSTRADOS = 2;

/** Los primeros dos y cuantos mas quedan: el detalle tiene que entrar en una linea. */
function algunos(nombres: string[]): string {
  const resto = nombres.length - MOSTRADOS;
  const lista = nombres.slice(0, MOSTRADOS).join(' · ');
  return resto > 0 ? `${lista} y ${resto} más` : lista;
}

const aviso = (texto: string, enlace: string, detalle: string, accion: string) => ({
  texto,
  enlace,
  detalle,
  accion,
});

const enDias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

function deDobles(casos: PosibleDoble[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length > 1) {
    const texto = `${casos.length} pagos a proveedores parecen cargados dos veces.`;
    const cada = casos.map((d) => `${d.proveedor} (${formatearPesos(d.montoCentavos)})`);
    return [aviso(texto, gastosDelMesDe(casos), `${algunos(cada)}.`, 'Ver gastos')];
  }
  const cuando = c.diasEntre === 0 ? 'el mismo día' : `con ${enDias(c.diasEntre)} de diferencia`;
  const texto = `Hay dos pagos de ${formatearPesos(c.montoCentavos)} a ${c.proveedor} ${cuando}.`;
  const detalle = 'Revisá que no esté cargado dos veces.';
  return [aviso(texto, gastoDe(c.id), detalle, 'Revisar el gasto')];
}

function deDeudas(casos: Deudor[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length === 1) {
    const texto = `A ${c.proveedor} le debés ${formatearPesos(c.montoCentavos)}, vencido hace ${enDias(c.dias)}.`;
    const detalle = 'Anotá el pago desde su ficha, en Lo que le debés.';
    return [aviso(texto, fichaDe(c.proveedorId), detalle, 'Ver la deuda')];
  }
  const total = casos.reduce((suma, d) => suma + d.montoCentavos, 0);
  const texto = `A ${casos.length} proveedores les debés pagos vencidos: ${formatearPesos(total)}.`;
  const cada = casos.map((d) => `${d.proveedor} (${formatearPesos(d.montoCentavos)})`);
  return [aviso(texto, PROVEEDORES, `${algunos(cada)}.`, 'Ver proveedores')];
}

function deFaltantes(casos: Faltante[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length === 1) {
    const texto = `Del pedido a ${c.proveedor} faltaron ${algunos(c.faltaron)}.`;
    const detalle = 'Si no te lo van a mandar, reclamalo o volvé a pedirlo.';
    return [aviso(texto, enlaceDeLaCompra(c.compraId), detalle, 'Ver lo que vino')];
  }
  const texto = `${casos.length} pedidos llegaron incompletos.`;
  const detalle = `${algunos(casos.map((f) => f.proveedor))}.`;
  return [aviso(texto, PROVEEDORES, detalle, 'Ver proveedores')];
}

function deRaros(casos: PagoRaro[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length > 1) {
    const texto = `${casos.length} pagos a proveedores están muy por encima de lo habitual.`;
    const cada = casos.map((r) => `${r.proveedor} (${formatearPesos(r.montoCentavos)})`);
    return [aviso(texto, gastosDelMesDe(casos), `${algunos(cada)}.`, 'Ver gastos')];
  }
  const veces = Math.floor(c.montoCentavos / c.habitual);
  const texto = `Le pagaste ${formatearPesos(c.montoCentavos)} a ${c.proveedor}, ${veces} veces lo habitual.`;
  const detalle = `Lo habitual son ${formatearPesos(c.habitual)}. Revisá que no sea un error de carga.`;
  return [aviso(texto, gastoDe(c.id), detalle, 'Revisar el gasto')];
}

/** El saldo a favor por notas de crédito (pedidos 197 y 241): avisa hasta que se usa. */
function deTeDeben(casos: ATuFavor[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length === 1) {
    const texto = `Tenés ${formatearPesos(c.centavos)} a favor con ${c.proveedor}.`;
    const detalle = 'Es por notas de crédito: usalo al pagarle.';
    return [aviso(texto, fichaDe(c.proveedorId), detalle, 'Ver el proveedor')];
  }
  const total = casos.reduce((suma, t) => suma + t.centavos, 0);
  const texto = `Tenés ${formatearPesos(total)} a favor con ${casos.length} proveedores.`;
  const cada = casos.map((t) => `${t.proveedor} (${formatearPesos(t.centavos)})`);
  const detalle = `${algunos(cada)}. Usalo al pagarles.`;
  return [aviso(texto, `${PROVEEDORES}/notas-de-credito`, detalle, 'Ver las notas')];
}

// Todos suman en Proveedores aunque lleven a Gastos: la seccion manda en el grupo y la barra.
const sumando = (cuantos: number, avisos: Aviso[]): Aviso[] =>
  avisos.map((a) => ({ ...a, seccion: 'proveedores', cantidad: cuantos }));

/** Los avisos de Proveedores (pedido 125): uno por tipo, para que entren en la tarjeta. */
export function avisosDeProveedores(casos?: CasosDeProveedores): Aviso[] {
  if (!casos) return [];
  const { dobles, deudas, faltantes, raros, teDeben } = casos;
  return [
    ...sumando(dobles.length, deDobles(dobles)),
    ...sumando(deudas.length, deDeudas(deudas)),
    ...sumando(faltantes.length, deFaltantes(faltantes)),
    ...sumando(raros.length, deRaros(raros)),
    ...sumando(teDeben.length, deTeDeben(teDeben)),
  ];
}
