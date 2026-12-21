import { enlaceDeLaCompra } from '../compras/destino';
import { fechaParaMostrar } from '../gastos/pantalla';
import { formatearPesos } from '../plata';
import { textosDeRenglones, type RenglonDeVenta } from '../ventas/renglonesEditados';
import { ACCIONES, CAMPOS, DATOS, guardaCodigo, OCULTAS, VALORES } from './diccionario';
import { pagosDeLaVenta } from './ventaResumida';

export type Fila = Record<string, unknown>;
export type RegistroDeAuditoria = {
  id: number;
  fecha: string;
  tabla: string;
  registro_id: string;
  accion: string;
  usuario_id: string | null;
  antes: Fila | null;
  despues: Fila | null;
  motivo: string | null;
  /**
   * A que pertenece el dato hoy (el producto de un precio, la categoria de una presentacion).
   * Un cambio guarda solo lo que cambio: sin esto no se sabria de que producto era el precio.
   */
  contexto?: Fila | null;
};
/** Nombre de cada categoria, proveedor, producto o persona que aparece en los registros. */
export type Nombres = Map<string, string>;
export type Cambio = { campo: string; antes: string | null; despues: string | null };

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const INSTANTE = /^\d{4}-\d{2}-\d{2}T/;
const HORA = /^\d{2}:\d{2}:00$/;
const HORA_EN_ARGENTINA = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export const datoDe = (tabla: string) => DATOS[tabla] ?? { modulo: 'Otros', dato: tabla };
// La subida del Excel deja un solo registro en `ventas`, pero no es una venta: es el lote.
const esSubida = (registro: RegistroDeAuditoria) => registro.accion === 'importacion';

/** El modulo y el dato de un registro; la subida del Excel se lee como las ventas de Fudo. */
export const datoDelRegistro = (registro: RegistroDeAuditoria) =>
  esSubida(registro) ? { modulo: 'Ventas', dato: 'Ventas de Fudo' } : datoDe(registro.tabla);
export const nombreDeCampo = (columna: string) => CAMPOS[columna] ?? columna;
export const nombreDeAccion = (accion: string) => ACCIONES[accion] ?? accion;

/** Un instante como dia y hora en Argentina: 09/10/2026 12:30. */
export function fechaYHora(instante: string): string {
  const partes = new Map(
    HORA_EN_ARGENTINA.formatToParts(new Date(instante)).map((p) => [p.type, p.value]),
  );
  const dia = `${partes.get('day')}/${partes.get('month')}/${partes.get('year')}`;
  return `${dia} ${partes.get('hour')}:${partes.get('minute')}`;
}

/** La hora y el día (sin el año) de un movimiento, para la ficha de la fila. */
export function horaYDia(instante: string): { hora: string; dia: string } {
  const [dia = '', hora = ''] = fechaYHora(instante).split(' ');
  return { hora, dia: dia.slice(0, 5) };
}

const SIN_NOMBRE = 'Dato no disponible';

// Lo que una venta guarda como lista. Cualquier otra lista no se muestra: sería código de la base.
function textoDeLista(columna: string, valor: unknown): string {
  if (!Array.isArray(valor)) return SIN_NOMBRE;
  if (columna === 'pagos') return pagosDeLaVenta(valor as Parameters<typeof pagosDeLaVenta>[0]);
  if (columna === 'renglones') return textosDeRenglones(valor as RenglonDeVenta[], []).antes;
  return SIN_NOMBRE;
}

function textoDeTexto(valor: string): string {
  if (DIA.test(valor)) return fechaParaMostrar(valor);
  if (INSTANTE.test(valor)) return fechaYHora(valor);
  if (HORA.test(valor)) return valor.slice(0, 5);
  return VALORES[valor] ?? valor;
}

export function textoDe(columna: string, valor: unknown, nombres: Nombres): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (columna.endsWith('_centavos') && typeof valor === 'number') return formatearPesos(valor);
  if (guardaCodigo(columna)) return nombres.get(String(valor)) ?? SIN_NOMBRE;
  if (typeof valor === 'number') return String(valor).replace('.', ',');
  return typeof valor === 'string' ? textoDeTexto(valor) : textoDeLista(columna, valor);
}

type Lados = Pick<Cambio, 'antes' | 'despues'>;

function ladosDe(columna: string, antes: Fila, despues: Fila, nombres: Nombres): Lados {
  const [previo, nuevo] = [antes[columna], despues[columna]];
  if (columna === 'renglones' && Array.isArray(previo) && Array.isArray(nuevo)) {
    return textosDeRenglones(previo, nuevo);
  }
  return { antes: textoDe(columna, previo, nombres), despues: textoDe(columna, nuevo, nombres) };
}

/**
 * Cada campo que se cargo o cambio, con su nombre y sus valores como se leen en pantalla. Lo que
 * se lee igual antes y despues no es un cambio para quien mira.
 */
export function cambiosDe(registro: RegistroDeAuditoria, nombres: Nombres): Cambio[] {
  const { antes } = registro;
  const despues = registro.despues ?? {};
  const columnas = Object.keys(despues).filter((columna) => !OCULTAS.has(columna));
  if (!antes) {
    return columnas.map((columna) => ({
      campo: nombreDeCampo(columna),
      antes: null,
      despues: textoDe(columna, despues[columna], nombres),
    }));
  }
  return columnas
    .map((c) => ({ campo: nombreDeCampo(c), ...ladosDe(c, antes, despues, nombres) }))
    .filter((cambio) => cambio.antes !== cambio.despues);
}

const deFila = (registro: RegistroDeAuditoria, columna: string) => {
  const valor =
    registro.despues?.[columna] ?? registro.antes?.[columna] ?? registro.contexto?.[columna];
  return typeof valor === 'string' ? valor : null;
};

// Tablas cuyo dato tiene nombre propio: el registro se lee "Proveedor · La Serenisima".
const CON_NOMBRE = new Set([
  'perfiles',
  'proveedores',
  'insumos',
  'productos',
  'categorias',
  'presentaciones',
  'categorias_de_gasto',
  'cierres_de_caja',
  'gastos_recurrentes',
  'canales_de_venta',
  'formas_de_compra',
]);

function periodoDeLaSubida(registro: RegistroDeAuditoria): string | null {
  const desde = deFila(registro, 'desde');
  const hasta = deFila(registro, 'hasta');
  if (!desde || !hasta) return null;
  return `${fechaParaMostrar(desde)} al ${fechaParaMostrar(hasta)}`;
}

/** Cual dato fue: su nombre, o el producto y la presentacion de un precio; null si no tiene. */
export function nombreDelDato(registro: RegistroDeAuditoria, nombres: Nombres): string | null {
  if (esSubida(registro)) return periodoDeLaSubida(registro);
  if (CON_NOMBRE.has(registro.tabla)) {
    // Lo que se dio de baja ya no está en su tabla: el nombre queda en el registro.
    return nombres.get(registro.registro_id) ?? deFila(registro, 'nombre');
  }
  if (registro.tabla !== 'precios') return null;
  const partes = [deFila(registro, 'producto_id'), deFila(registro, 'presentacion_id')]
    .map((id) => (id ? nombres.get(id) : undefined))
    .filter((nombre): nombre is string => Boolean(nombre));
  return partes.length > 0 ? partes.join(' · ') : null;
}

const deLaVenta = (registro: RegistroDeAuditoria) => {
  const venta = deFila(registro, 'venta_id');
  return venta ? `/admin/ventas/${venta}` : '/admin/ventas';
};

const RUTAS: Record<string, (registro: RegistroDeAuditoria) => string | null> = {
  ventas: (r) => `/admin/ventas/${r.registro_id}`,
  renglones_de_venta: deLaVenta,
  pagos_de_venta: deLaVenta,
  gastos: (r) => `/admin/gastos/${r.registro_id}`,
  gastos_recurrentes: (r) => `/admin/gastos/fijos/${r.registro_id}`,
  // Las categorías se editan en una ventana dentro de Gastos.
  categorias_de_gasto: () => '/admin/gastos',
  // Lo por pagar se ve y se paga en Próximos pagos.
  gastos_por_pagar: () => '/admin/gastos',
  proveedores: (r) => `/admin/proveedores/${r.registro_id}`,
  insumos: (r) => `/admin/materia-prima/${r.registro_id}`,
  compras: (r) => enlaceDeLaCompra(r.registro_id),
  renglones_de_compra: (r) => {
    const compra = deFila(r, 'compra_id');
    return compra ? enlaceDeLaCompra(compra) : '/admin/compras';
  },
  recetas: (r) => {
    const producto = deFila(r, 'producto_id');
    return producto ? `/admin/costos/productos/${producto}` : '/admin/costos';
  },
  // Un renglon no guarda el producto: lleva a la lista de Costos.
  renglones_de_receta: () => '/admin/costos',
  costos_de_presentacion: () => '/admin/costos/ajustes',
  configuracion_de_costos: () => '/admin/costos/ajustes',
  formas_de_compra: (r) => {
    const insumo = deFila(r, 'insumo_id');
    return insumo
      ? `/admin/materia-prima/${insumo}/formas/${r.registro_id}`
      : '/admin/materia-prima';
  },
  cierres_de_caja: (r) => `/admin/caja/cierres/${r.registro_id}`,
  retiros_de_caja: (r) => {
    const cierre = deFila(r, 'cierre_id');
    return cierre ? `/admin/caja/cierres/${cierre}` : '/admin/caja/control';
  },
  ingresos_de_caja: (r) => {
    const cierre = deFila(r, 'cierre_id');
    return cierre ? `/admin/caja/cierres/${cierre}` : '/admin/caja/control';
  },
  movimientos_de_caja: () => '/admin/caja/control',
  configuracion_de_caja: () => '/admin/caja/control',
  dias_sin_abrir: () => '/admin/caja/control?estado=no_abrio',
  postergaciones_de_cierre: () => '/admin/caja/control',
  perfiles: () => '/admin/usuarios',
  productos: (r) => `/admin/menu/productos/${r.registro_id}`,
  precios: (r) => {
    const producto = deFila(r, 'producto_id');
    return producto ? `/admin/menu/productos/${producto}` : '/admin/menu';
  },
  categorias: (r) => `/admin/menu/categorias/${r.registro_id}`,
  presentaciones: (r) => {
    const categoria = deFila(r, 'categoria_id');
    return categoria ? `/admin/menu/categorias/${categoria}` : '/admin/menu';
  },
  aumentos: () => '/admin/menu',
};

// La subida lleva a la lista de Ventas filtrada por el periodo que cubrio el Excel.
function enlaceDeLaSubida(registro: RegistroDeAuditoria): string {
  const desde = deFila(registro, 'desde');
  const hasta = deFila(registro, 'hasta');
  if (!desde || !hasta) return '/admin/ventas';
  return `/admin/ventas?${new URLSearchParams({ desde, hasta })}`;
}

/** Adonde ir para ver el dato: su pantalla, la que lo contiene, o ninguna. */
export function enlaceDe(registro: RegistroDeAuditoria): string | null {
  if (esSubida(registro)) return enlaceDeLaSubida(registro);
  return RUTAS[registro.tabla]?.(registro) ?? null;
}

/**
 * Quien lo hizo: la persona de la sesión; si el movimiento no la trae (un proceso automático o una
 * carga por fuera de la sesión), quien figura como quien cargó el dato; si no, el sistema.
 */
export function quienFue(registro: RegistroDeAuditoria, nombres: Nombres): string {
  const cargo = registro.despues?.creado_por ?? registro.despues?.cargado_por;
  const quien = registro.usuario_id ?? (typeof cargo === 'string' ? cargo : null);
  return personaDe(quien, nombres);
}

/** Quien hizo el registro: su nombre, el sistema si fue un proceso automatico. */
export function personaDe(usuarioId: string | null, nombres: Nombres): string {
  if (!usuarioId) return 'El sistema';
  return nombres.get(usuarioId) ?? 'Dato no disponible';
}

/** En un cambio, los campos que cambiaron; en el resto, nada: la accion ya lo dice. */
export function resumenDe(registro: RegistroDeAuditoria): string {
  if (registro.accion !== 'cambio') return '';
  const { antes, despues } = registro;
  const cambio = (columna: string) =>
    !antes || JSON.stringify(antes[columna]) !== JSON.stringify(despues?.[columna]);
  return Object.keys(despues ?? {})
    .filter((columna) => !OCULTAS.has(columna) && cambio(columna))
    .map(nombreDeCampo)
    .join(', ');
}
