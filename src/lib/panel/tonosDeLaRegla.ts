/**
 * La regla de color de Santiago (2026-11-21) con los nombres de tono del frente bento: verde
 * ("bien") es que está bien, rojo ("mal") que está mal o es una alerta, gris ("apagado") que está
 * desactivado; violeta, rojo y naranja distinguen; el Mediodía va en amarillo.
 */
export type TonoDeLaRegla =
  | 'bien'
  | 'mal'
  | 'apagado'
  | 'violeta'
  | 'naranja'
  | 'azul'
  | 'turquesa'
  | 'fucsia'
  | 'cielo'
  | 'amarillo';

// Ocho colores distintos: un tipo nuevo no repite el de otro hasta pasar el octavo.
const DISTINTOS: TonoDeLaRegla[] = [
  'violeta',
  'mal',
  'naranja',
  'azul',
  'turquesa',
  'fucsia',
  'cielo',
  'amarillo',
];

/** El tipo de venta por su lugar en Tipos de venta; Otro y los que ya no están, apagados. */
export function tonoDelTipo(nombre: string, tipos: string[]): TonoDeLaRegla {
  const lugar = tipos.filter((t) => t.trim().toLowerCase() !== 'otro').indexOf(nombre);
  if (lugar < 0) return 'apagado';
  return DISTINTOS[lugar % DISTINTOS.length]!;
}

const MEDIOS: Record<string, TonoDeLaRegla> = {
  // Cada medio con su propio color, sin repetir (Santiago, 2026-11-21).
  efectivo: 'violeta',
  credito: 'azul',
  debito: 'naranja',
  qr: 'turquesa',
  transferencia: 'amarillo',
  // Los de los gastos: los que se llaman igual, con el mismo color.
  efectivo_caja: 'violeta',
  tarjeta: 'azul',
  cheque: 'naranja',
};

export const tonoDelMedio = (medio: string): TonoDeLaRegla => MEDIOS[medio] ?? 'apagado';

const ACCIONES: Record<string, TonoDeLaRegla> = {
  alta: 'bien',
  reactivacion: 'azul',
  anulacion: 'mal',
  desactivacion: 'apagado',
  baja: 'apagado',
};

export const tonoDeAccion = (accion: string): TonoDeLaRegla => ACCIONES[accion] ?? 'violeta';

export const tonoDeTurno = (turno: number): TonoDeLaRegla => (turno === 1 ? 'amarillo' : 'violeta');

const FRECUENCIAS: Record<string, TonoDeLaRegla> = {
  mensual: 'violeta',
  bimestral: 'naranja',
  anual: 'mal',
};

/** Cada cuánto se repite un gasto fijo: un tono por frecuencia, para distinguirlas. */
export const tonoDeFrecuencia = (frecuencia: string): TonoDeLaRegla =>
  FRECUENCIAS[frecuencia] ?? 'apagado';

// En Usuarios, cada rol y cada estado con un color propio (Santiago, 2026-11-23): el estado sigue
// la regla (verde entra, gris afuera, rojo rechazada, naranja espera); los roles toman los que quedan.
const ROLES: Record<string, TonoDeLaRegla> = {
  admin: 'violeta',
  caja: 'turquesa',
  invitado: 'amarillo',
  encargado: 'azul',
};

export const tonoDeRol = (rol: string): TonoDeLaRegla => ROLES[rol] ?? 'apagado';

const ESTADOS_DE_CUENTA: Record<string, TonoDeLaRegla> = {
  Pendiente: 'naranja',
  Activa: 'bien',
  Desactivada: 'apagado',
  Rechazada: 'mal',
};

export const tonoDeEstadoDeCuenta = (estado: string): TonoDeLaRegla =>
  ESTADOS_DE_CUENTA[estado] ?? 'apagado';
