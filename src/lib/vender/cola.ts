import type { Resultado } from '../resultado';
import { MENSAJES } from '../usuarios/errores';
import type { EleccionDeCobro } from './cobro';
import type { DescuentoEscrito } from './descuento';
import { MENSAJES_DEL_MOSTRADOR } from './escritura';
import type { RenglonDelTicket } from './ticket';

/** Lo mínimo del almacén del navegador (localStorage) que usa la cola. */
export type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

/** Lo que se veía en la pantalla al cobrar, para volver a abrirla y corregirla (pedido 239). */
export type Borrador = {
  ticket: RenglonDelTicket[];
  tipo: string | null;
  eleccion: EleccionDeCobro;
  descuento: DescuentoEscrito | null;
  motivoPrecio: string;
};

export type Persona = { id: string; nombre: string };

/** Quién la cobró, cuándo y qué llevaba. Las que quedaron de antes del pedido 239 no lo tienen. */
export type NotaDeLaVenta = {
  detalle?: string;
  cobradaEn?: string;
  cobradaPor?: Persona;
  borrador?: Borrador;
  /** Por qué la base no la aceptó: no se vuelve a mandar sola. */
  rechazo?: string;
};

/** Una venta cobrada sin conexión: lo que se manda a la base, con su clave y el total. */
export type VentaEnCola = { clave: string; totalCentavos: number } & NotaDeLaVenta &
  Record<string, unknown>;

const CLAVE = 'ventas-sin-mandar';

export function leerCola(almacen: Almacen): VentaEnCola[] {
  try {
    const leido: unknown = JSON.parse(almacen.getItem(CLAVE) ?? '[]');
    return Array.isArray(leido) ? (leido as VentaEnCola[]) : [];
  } catch {
    return [];
  }
}

const guardar = (almacen: Almacen, cola: VentaEnCola[]) =>
  almacen.setItem(CLAVE, JSON.stringify(cola));

/** La clave hace que la base no la duplique si se manda dos veces: acá tampoco se repite. */
export function encolar(almacen: Almacen, venta: VentaEnCola) {
  const cola = leerCola(almacen);
  const ya = cola.some((v) => v.clave === venta.clave);
  guardar(almacen, ya ? cola.map((v) => (v.clave === venta.clave ? venta : v)) : [...cola, venta]);
}

export const sacarDeLaCola = (almacen: Almacen, clave: string) =>
  guardar(
    almacen,
    leerCola(almacen).filter((v) => v.clave !== clave),
  );

export const marcarRechazo = (almacen: Almacen, clave: string, rechazo: string) =>
  guardar(
    almacen,
    leerCola(almacen).map((v) => (v.clave === clave ? { ...v, rechazo } : v)),
  );

// Se arreglan solos: al cargar el cierre, al día siguiente, al ingresar o al volver la conexión.
const SE_ARREGLAN_SOLOS: ReadonlySet<string> = new Set([
  MENSAJES_DEL_MOSTRADOR.horaDelCierre,
  MENSAJES_DEL_MOSTRADOR.cajaCerrada,
  MENSAJES_DEL_MOSTRADOR.generico,
  MENSAJES_DEL_MOSTRADOR.sinPermiso,
  MENSAJES.sesionVencida,
  MENSAJES.sinPermiso,
  MENSAJES.desactivada,
]);

/** Qué hacer con una venta de la cola según lo que contestó la base; null, si no contestó. */
export function trasMandar(resultado: Resultado<unknown> | null): 'sacar' | 'esperar' | 'marcar' {
  if (!resultado) return 'esperar';
  if (resultado.ok) return 'sacar';
  return SE_ARREGLAN_SOLOS.has(resultado.mensaje) ? 'esperar' : 'marcar';
}

/** La cobró otra persona: mandarla sola la pondría a nombre de quien ingresó después. */
export const esDeOtraPersona = (venta: VentaEnCola, quienId: string) =>
  !!venta.cobradaPor && venta.cobradaPor.id !== quienId;

/** Las que se mandan solas: ni rechazadas ni de otra persona. */
export const paraMandar = (cola: VentaEnCola[], quienId: string) =>
  cola.filter((v) => !v.rechazo && !esDeOtraPersona(v, quienId));

/** Lo que llevaba, en una línea: «2 × Café (Mediano), 300 g de Masas». */
export const detalleDelTicket = (ticket: RenglonDelTicket[]) =>
  ticket
    .map((r) =>
      r.gramos ? `${r.gramos} g de ${r.nombre}` : `${r.cantidad} × ${r.nombre} (${r.presentacion})`,
    )
    .join(', ');
