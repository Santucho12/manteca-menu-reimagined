import { nombreDelTurno } from '../caja/turnos';
import { resumenDeHijos } from './hijos';
import { CAMPOS } from './diccionario';
import { cambiosDe, datoDelRegistro, nombreDelDato, textoDe } from './textos';
import type { Nombres, RegistroDeAuditoria } from './textos';

// Cada tabla, las columnas que mejor la cuentan en la lista. Lo que no está acá usa las de abajo.
const FICHAS: Record<string, string[]> = {
  retiros_de_caja: ['monto_centavos', 'quien'],
  ingresos_de_caja: ['monto_centavos', 'detalle'],
  movimientos_de_caja: ['tipo', 'monto_centavos', 'detalle'],
  controles_de_cierre: ['canal_id', 'total_centavos', 'cantidad'],
  gastos: ['descripcion', 'monto_centavos', 'fecha'],
  ventas: ['total_centavos', 'pagos'],
  compras: ['proveedor_id', 'total_centavos', 'trajo'],
  pagos_de_venta: ['medio', 'monto_centavos'],
  renglones_de_venta: ['descripcion', 'cantidad', 'subtotal_centavos'],
  cierres_de_caja: ['fecha', 'turno', 'efectivo_centavos'],
  perfiles: ['nombre', 'email', 'rol'],
  postergaciones_de_cierre: ['fecha', 'turno'],
  proveedores_de_formas: ['proveedor_id', 'forma_de_compra_id', 'precio_referencia_centavos'],
  formas_de_compra: ['insumo_id', 'como_se_compra'],
  formas_apagadas: ['producto_id', 'presentacion_id'],
  precios: ['producto_id', 'presentacion_id', 'monto_centavos'],
  recetas: ['producto_id', 'presentacion_id'],
  renglones_de_receta: ['insumo_id', 'cantidad'],
  renglones_de_preparacion: ['insumo_id', 'cantidad'],
  costos_de_presentacion: ['presentacion_id', 'agregado_centavos'],
  configuracion_de_costos: ['recargo_minimo_porcentaje', 'recargo_objetivo_porcentaje'],
  aumentos: ['categoria_id', 'porcentaje'],
};
const COLUMNAS_UTILES = [
  'nombre',
  'descripcion',
  'detalle',
  'telefono',
  'monto_centavos',
  'total_centavos',
  'cantidad',
  'fecha',
];
const MAXIMO_DE_LA_LISTA = 3;
const MAXIMO_DE_CAMBIOS = 2;

export type Leer = (columna: string) => string | null;

/** Lee una columna del registro (lo cargado, o lo que había) ya como se ve en pantalla. */
export function lectorDe(registro: RegistroDeAuditoria, nombres: Nombres): Leer {
  const hijos = resumenDeHijos(registro.contexto, nombres);
  return (columna) => {
    const { despues, antes, contexto } = registro;
    const valor = despues?.[columna] ?? antes?.[columna] ?? contexto?.[columna];
    if (valor === null || valor === undefined || valor === '') return hijos[columna] ?? null;
    if (columna === 'turno') return nombreDelTurno(Number(valor) === 1 ? 1 : 2);
    return textoDe(columna, valor, nombres);
  };
}

function ficha(registro: RegistroDeAuditoria, leer: Leer): string {
  const columnas = FICHAS[registro.tabla] ?? COLUMNAS_UTILES;
  const datos = columnas.flatMap((c) => {
    const valor = leer(c);
    return valor ? [`${CAMPOS[c] ?? c}: ${valor}`] : [];
  });
  return datos.slice(0, FICHAS[registro.tabla] ? columnas.length : MAXIMO_DE_LA_LISTA).join(' · ');
}

const INTERNO = 'n dato interno, que no se muestra';

function deUnCambio(registro: RegistroDeAuditoria, nombres: Nombres): string {
  const cambios = cambiosDe(registro, nombres);
  if (cambios.length === 0) return `U${INTERNO}`;
  const vistos = cambios
    .slice(0, MAXIMO_DE_CAMBIOS)
    .map((c) => `${c.campo}: ${c.antes} → ${c.despues}`);
  const mas = cambios.length - vistos.length;
  return `${vistos.join(' · ')}${mas > 0 ? ` y ${mas} más` : ''}`;
}

const CON_FECHA_Y_TOTAL = new Set(['ventas', 'compras']);

/** De cuál se habla: su nombre o, en una venta y en una compra, de qué día y de cuánto fue. */
function deCual(registro: RegistroDeAuditoria, nombres: Nombres): string | null {
  if (!CON_FECHA_Y_TOTAL.has(registro.tabla)) return nombreDelDato(registro, nombres);
  const leer = lectorDe(registro, nombres);
  const [quien, fecha, total] = [leer('proveedor_id'), leer('fecha'), leer('total_centavos')];
  if (!fecha) return null;
  return [quien, `Del ${fecha}`, total].filter(Boolean).join(', ');
}

const juntos = (partes: (string | null)[]) => partes.filter(Boolean).join(' · ');

/** La línea de la lista: de cuál se trata y qué cargó, de qué a qué cambió, o por qué se anuló. */
export function lineaDeLaLista(registro: RegistroDeAuditoria, nombres: Nombres): string {
  if (registro.accion === 'alta') return ficha(registro, lectorDe(registro, nombres));
  const cual = deCual(registro, nombres);
  if (registro.accion === 'cambio') return juntos([cual, deUnCambio(registro, nombres)]);
  return juntos([cual, registro.motivo ? `Motivo: ${registro.motivo}` : null]);
}

type Genero = { femenino: boolean; plural: boolean };

function generoDe(dato: string): Genero {
  const palabra = dato.split(' ')[0]!.toLowerCase();
  if (palabra.endsWith('s')) return { femenino: /(as|dades)$/.test(palabra), plural: true };
  return { femenino: /(a|ión)$/.test(palabra) && palabra !== 'día', plural: false };
}

// «la venta», «el gasto», «una venta», «un gasto»: por cómo termina la primera palabra.
function articulo(dato: string, definido: boolean): string {
  const palabra = dato.split(' ')[0]!.toLowerCase();
  const femenino = /(a|ión)$/.test(palabra) && palabra !== 'día';
  if (palabra.endsWith('s')) return definido ? (palabra.endsWith('as') ? 'las' : 'los') : 'unos';
  if (definido) return femenino ? 'la' : 'el';
  return femenino ? 'una' : 'un';
}

const algo = (dato: string) => `${articulo(dato, false)} ${dato.toLowerCase()}`;
const eso = (dato: string) => `${articulo(dato, true)} ${dato.toLowerCase()}`;
export const delTurno = (turno: string | null) =>
  turno === 'Noche' ? 'de la Noche' : 'del Mediodía';
const cosa = (titulo: string, texto: string | null) => (texto ? ` ${titulo}: ${texto}.` : '');
const en = (cierre: string | null) => (cierre ? `, en ${cierre}` : '');

// Cómo se cuenta lo cargado en las tablas de plata y de caja.
const RELATOS: Record<string, (l: Leer) => string> = {
  retiros_de_caja: (l) =>
    `Retiró ${l('monto_centavos')} de la caja (retiró ${l('quien')})${en(l('cierre_id'))}.`,
  ingresos_de_caja: (l) =>
    `Metió ${l('monto_centavos')} en la caja (${l('detalle')})${en(l('cierre_id'))}.`,
  movimientos_de_caja: (l) =>
    `Anotó ${l('tipo')?.toLowerCase()} de ${l('monto_centavos')} (${l('detalle')}) en el turno ${l('turno')} del ${l('fecha')}.`,
  controles_de_cierre: (l) =>
    `Declaró que ${l('canal_id')} facturó ${l('total_centavos')}${l('cantidad') ? ` en ${l('cantidad')} ventas` : ''}${en(l('cierre_id'))}.`,
  gastos: (l) =>
    `Cargó un gasto de ${l('monto_centavos')}: ${l('descripcion') ?? 'sin descripción'}${l('categoria_id') ? `, en la categoría ${l('categoria_id')}` : ''}${l('fecha') ? `, del ${l('fecha')}` : ''}.`,
  ventas: (l) =>
    `Cobró una venta de ${l('total_centavos')} el ${l('fecha')}, en el turno ${l('turno')}.${cosa('Llevó', l('productos'))}${cosa('Pagó', l('pagos'))}`,
  compras: (l) =>
    `Cargó una compra${l('proveedor_id') ? ` a ${l('proveedor_id')}` : ''}${l('fecha') ? ` del ${l('fecha')}` : ''}, por ${l('total_centavos')}.${cosa('Trajo', l('trajo_todo'))}`,
  pagos_de_venta: (l) => `Cobró ${l('monto_centavos')} con ${l('medio')} en una venta.`,
  renglones_de_venta: (l) =>
    `Agregó ${l('descripcion')} × ${l('cantidad')} a una venta, por ${l('subtotal_centavos')}.`,
  cierres_de_caja: (l) =>
    `Cargó el cierre ${delTurno(l('turno'))} del ${l('fecha')}: efectivo contado ${l('efectivo_centavos')}, fondo inicial ${l('fondo_inicial_centavos')}, queda en la caja ${l('queda_en_caja_centavos')}.${cosa('Retiros', l('retiros'))}${cosa('Ingresos', l('ingresos'))}${cosa('Gastos', l('gastos'))}${cosa('Tipos de venta', l('tipos'))}`,
  perfiles: (l) => `Creó el usuario ${l('nombre')} (${l('email')}) con rol ${l('rol')}.`,
};

const VERBOS: Record<string, string> = {
  desactivacion: 'Desactivó',
  reactivacion: 'Reactivó',
  baja: 'Dio de baja',
  importacion: 'Subió',
};
const DE_CONTRASENAS: Record<string, string> = {
  reseteo_de_contrasena: 'Reseteó',
  cambio_de_contrasena: 'Cambió',
};

function deLaAlta(registro: RegistroDeAuditoria, leer: Leer, dato: string): string {
  const relato = RELATOS[registro.tabla];
  if (relato) return relato(leer);
  const con = ficha(registro, leer);
  return `Cargó ${algo(dato)}${con ? ` con: ${con}` : ''}.`;
}

/** «la venta del 21/11/2026, de $8.400,00», «el proveedor · La Serenísima». */
function cualFue(registro: RegistroDeAuditoria, nombres: Nombres): string {
  const { dato } = datoDelRegistro(registro);
  const leer = lectorDe(registro, nombres);
  if (!CON_FECHA_Y_TOTAL.has(registro.tabla) || !leer('fecha')) {
    const nombre = nombreDelDato(registro, nombres);
    return `${eso(dato)}${nombre ? ` · ${nombre}` : ''}`;
  }
  const [quien, total] = [leer('proveedor_id'), leer('total_centavos')];
  const a = quien ? ` a ${quien}` : '';
  return `${eso(dato)}${a} del ${leer('fecha')}${total ? `, de ${total}` : ''}`;
}

function deLoDemas(registro: RegistroDeAuditoria, nombres: Nombres): string {
  const contrasena = DE_CONTRASENAS[registro.accion];
  if (!contrasena) return `${VERBOS[registro.accion] ?? 'Anuló'} ${cualFue(registro, nombres)}.`;
  const nombre = nombreDelDato(registro, nombres);
  return `${contrasena} la contraseña${nombre ? ` de ${nombre}` : ''}.`;
}

/** Lo que hizo la persona, en frases con los datos: una por cosa cambiada. */
export function queHizo(registro: RegistroDeAuditoria, nombres: Nombres): string[] {
  const { accion, tabla, motivo } = registro;
  if (accion === 'cambio') return [cambiosEnUnaFrase(registro, nombres)];
  if (accion === 'alta') {
    const leer = lectorDe(registro, nombres);
    if (tabla === 'cierres_de_caja') return frasesDelCierre(leer);
    return [deLaAlta(registro, leer, datoDelRegistro(registro).dato)];
  }
  return [deLoDemas(registro, nombres), ...(motivo ? [`Motivo: ${motivo}.`] : [])];
}

const PARTICIPIOS: Record<string, string> = {
  alta: 'cargad',
  cambio: 'modificad',
  anulacion: 'anulad',
  desactivacion: 'desactivad',
  reactivacion: 'reactivad',
  baja: 'dad',
};
const TITULOS_FIJOS: Record<string, string> = {
  reseteo_de_contrasena: 'Contraseña reseteada',
  cambio_de_contrasena: 'Contraseña cambiada',
  importacion: 'Excel de Fudo subido',
};

/** El título de un movimiento: el dato y lo que le pasó, «Retiro cargado», «Venta anulada». */
export function tituloDelMovimiento(registro: RegistroDeAuditoria): string {
  const fijo = TITULOS_FIJOS[registro.accion];
  if (fijo) return fijo;
  const { dato } = datoDelRegistro(registro);
  const { femenino, plural } = generoDe(dato);
  const participio = PARTICIPIOS[registro.accion] ?? registro.accion;
  const deBaja = registro.accion === 'baja' ? ' de baja' : '';
  return `${dato} ${participio}${femenino ? 'a' : 'o'}${plural ? 's' : ''}${deBaja}`;
}

// Todos los campos cambiados juntos: «Cambió A de x a y; B de x a y.»
function cambiosEnUnaFrase(registro: RegistroDeAuditoria, nombres: Nombres): string {
  const cambios = cambiosDe(registro, nombres).map(
    (c) => `${c.campo} de ${c.antes} a ${c.despues}`,
  );
  return cambios.length > 0 ? `Cambió ${cambios.join('; ')}.` : `Cambió u${INTERNO}.`;
}

// Un cierre se cuenta en una frase por tema: así se lee de un vistazo.
function frasesDelCierre(l: Leer): string[] {
  const partes: [string, string | null][] = [
    ['Retiros', l('retiros')],
    ['Ingresos', l('ingresos')],
    ['Gastos con la caja', l('gastos')],
    ['Facturado por tipo de venta', l('tipos')],
  ];
  return [
    `Cargó el cierre ${delTurno(l('turno'))} del ${l('fecha')}.`,
    `Efectivo contado: ${l('efectivo_centavos')} · Fondo inicial: ${l('fondo_inicial_centavos')} · Queda en la caja: ${l('queda_en_caja_centavos')}.`,
    ...partes.flatMap(([titulo, texto]) => (texto ? [`${titulo}: ${texto}.`] : [])),
  ];
}

export type FilaDeTabla = { concepto: string; valores: string[] };

/** El cierre cargado como tabla: un concepto por fila, y varios valores si hay varios (retiros, tipos). */
export function tablaDelCierre(
  registro: RegistroDeAuditoria,
  nombres: Nombres,
): FilaDeTabla[] | null {
  if (registro.tabla !== 'cierres_de_caja' || registro.accion !== 'alta') return null;
  const l = lectorDe(registro, nombres);
  const filas: [string, string | null][] = [
    ['Turno', `${l('turno')} del ${l('fecha')}`],
    ['Efectivo contado', l('efectivo_centavos')],
    ['Fondo inicial', l('fondo_inicial_centavos')],
    ['Queda en la caja', l('queda_en_caja_centavos')],
    ['Retiros', l('retiros')],
    ['Ingresos', l('ingresos')],
    ['Gastos con la caja', l('gastos')],
    ['Facturado por tipo de venta', l('tipos')],
  ];
  return filas.flatMap(([concepto, texto]) =>
    texto ? [{ concepto, valores: texto.split(', ') }] : [],
  );
}
