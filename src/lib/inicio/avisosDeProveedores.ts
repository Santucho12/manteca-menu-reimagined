import { enlaceDeLaCompra } from '../compras/destino';
import { formatearPesos } from '../plata';
import type { Aviso } from './avisos';
import type {
  CasosDeProveedores,
  Deudor,
  Faltante,
  PagoRaro,
  PosibleDoble,
  SinDetalle,
} from './casosDeProveedores';

const PROVEEDORES = '/admin/proveedores';
const fichaDe = (id: string) => `${PROVEEDORES}/${id}`;
const gastoDe = (id: string) => `/admin/gastos/${id}`;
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
    return [aviso(texto, '/admin/gastos', `${algunos(cada)}.`, 'Ver gastos')];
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
    return [aviso(texto, '/admin/gastos', `${algunos(cada)}.`, 'Ver gastos')];
  }
  const veces = Math.floor(c.montoCentavos / c.habitual);
  const texto = `Le pagaste ${formatearPesos(c.montoCentavos)} a ${c.proveedor}, ${veces} veces lo habitual.`;
  const detalle = `Lo habitual son ${formatearPesos(c.habitual)}. Revisá que no sea un error de carga.`;
  return [aviso(texto, gastoDe(c.id), detalle, 'Revisar el gasto')];
}

const pagosSinDetalle = (casos: SinDetalle[]) => casos.reduce((suma, c) => suma + c.cuantos, 0);

function deSinDetalle(casos: SinDetalle[]): Aviso[] {
  const [c] = casos;
  if (!c) return [];
  if (casos.length > 1) {
    const texto = `${pagosSinDetalle(casos)} pagos de mercadería no tienen cargado lo que vino.`;
    const cada = casos.map((s) => `${s.proveedor} (${s.cuantos})`);
    const enlace = '/admin/gastos?tipo=mercaderia';
    return [
      aviso(texto, enlace, `${algunos(cada)}. Sus precios no se actualizaron.`, 'Ver gastos'),
    ];
  }
  const pagos = `${c.cuantos} ${c.cuantos === 1 ? 'pago' : 'pagos'}`;
  const texto = `Tenés ${pagos} de mercadería a ${c.proveedor} sin cargar lo que vino.`;
  const enlace = c.cuantos === 1 ? gastoDe(c.ids[0]!) : fichaDe(c.proveedorId);
  return [aviso(texto, enlace, 'Sus precios no se actualizaron.', 'Completar')];
}

// Todos suman en Proveedores aunque lleven a Gastos: la seccion manda en el grupo y la barra.
const sumando = (cuantos: number, avisos: Aviso[]): Aviso[] =>
  avisos.map((a) => ({ ...a, seccion: 'proveedores', cantidad: cuantos }));

/** Los avisos de Proveedores (pedido 125): uno por tipo, para que entren en la tarjeta. */
export function avisosDeProveedores(casos?: CasosDeProveedores): Aviso[] {
  if (!casos) return [];
  const { dobles, deudas, faltantes, raros, sinDetalle } = casos;
  return [
    ...sumando(dobles.length, deDobles(dobles)),
    ...sumando(deudas.length, deDeudas(deudas)),
    ...sumando(faltantes.length, deFaltantes(faltantes)),
    ...sumando(raros.length, deRaros(raros)),
    ...sumando(pagosSinDetalle(sinDetalle), deSinDetalle(sinDetalle)),
  ];
}

/** Cuanto le suman estos avisos a Proveedores en la barra lateral. */
export const numeroDeProveedores = (casos: CasosDeProveedores) =>
  avisosDeProveedores(casos).reduce((suma, a) => suma + (a.cantidad ?? 0), 0);
