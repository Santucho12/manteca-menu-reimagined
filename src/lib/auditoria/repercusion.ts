import { delTurno, lectorDe, type Leer } from './detalle';
import type { Nombres, RegistroDeAuditoria } from './textos';

type Regla = (l: Leer, registro: RegistroDeAuditoria) => (string | null)[];

const sola =
  (texto: string): Regla =>
  () => [texto];
const cambiaA = (registro: RegistroDeAuditoria, columna: string) =>
  registro.despues !== null && columna in registro.despues;

// En qué repercutió cada cosa que se hace, por «tabla:acción»: qué otra parte del sistema cambia.
const REGLAS: Record<string, Regla> = {
  'ventas:alta': (l) => [
    `Suma ${l('total_centavos')} a las ventas del ${l('fecha')}.`,
    l('en_la_caja') === 'No'
      ? 'No pasó por la caja: no cambia lo esperado del cierre.'
      : `Entra en lo esperado del cierre ${delTurno(l('turno'))} del ${l('fecha')}.`,
  ],
  'ventas:anulacion': sola(
    'Deja de contar en las ventas, en los reportes y en lo esperado del cierre de su turno.',
  ),
  'ventas:cambio': sola(
    'Se recalculan los totales y lo esperado del cierre de su turno: si ya estaba cargado, puede quedar con diferencia.',
  ),
  'cierres_de_caja:alta': (l) => [
    `Queda cargado el cierre ${delTurno(l('turno'))} del ${l('fecha')}: no se puede cargar otro de ese turno.`,
    'Su resultado (cierra o con diferencia) se calcula contra las ventas del turno.',
    l('gastos') ? 'Los gastos con la caja pasaron a Gastos, para clasificar.' : null,
    `Lo que queda en la caja (${l('queda_en_caja_centavos')}) es el fondo inicial del turno siguiente.`,
  ],
  'cierres_de_caja:cambio': (_l, r) => [
    'Se recalcula su resultado contra las ventas del turno.',
    cambiaA(r, 'queda_en_caja_centavos')
      ? 'Cambia el fondo inicial que se sugiere para el turno siguiente.'
      : null,
  ],
  'cierres_de_caja:anulacion': () => [
    'El turno queda libre para cargar el cierre de nuevo.',
    'Los gastos que salieron de este cierre quedan anulados.',
    'Lo anotado en el turno vuelve a quedar anotado para el próximo cierre.',
  ],
  'gastos:alta': (l) => [
    `Suma ${l('monto_centavos')} a los gastos del ${l('fecha')}: baja el balance del mes.`,
    l('cierre_id') ? 'Salió de la caja: baja el efectivo esperado de ese cierre.' : null,
  ],
  'gastos:cambio': sola('El balance y los reportes de gastos pasan a usar el valor nuevo.'),
  'gastos:anulacion': sola('Deja de contar en el balance y en los reportes de gastos.'),
  'movimientos_de_caja:alta': (l) => [
    l('tipo') === 'Ingreso'
      ? 'Sube el efectivo esperado del cierre de ese turno.'
      : 'Baja el efectivo esperado del cierre de ese turno.',
    l('tipo') === 'Gasto' ? 'También queda como gasto en Gastos, con su categoría.' : null,
  ],
  'movimientos_de_caja:anulacion': sola('Deja de contar: ya no cambia lo esperado del cierre.'),
  'configuracion_de_caja:cambio': (_l, r) => [
    cambiaA(r, 'hora_cierre_mediodia') || cambiaA(r, 'hora_cierre_noche')
      ? 'Vender se traba a esa hora hasta cargar el cierre del turno.'
      : null,
    cambiaA(r, 'tolerancia_centavos')
      ? 'Una diferencia menor a ese monto figura como «cierra».'
      : null,
    cambiaA(r, 'diferencia_grande_centavos')
      ? 'Inicio avisa los cierres con una diferencia de ese monto o más.'
      : null,
  ],
  'perfiles:cambio': (_l, r) => [cambiaA(r, 'rol') ? 'Cambia a qué pantallas puede entrar.' : null],
  'perfiles:desactivacion': sola(
    'Ya no puede entrar al sistema; sus registros siguen a su nombre.',
  ),
  'perfiles:reactivacion': sola('Vuelve a poder entrar al sistema.'),
  'perfiles:reseteo_de_contrasena': sola('Tiene una contraseña temporal: la cambia al entrar.'),
  'perfiles:cambio_de_contrasena': sola(
    'Entra con la contraseña nueva; la anterior deja de servir.',
  ),
  'precios:alta': sola('El precio rige en Vender y en la carta; las ventas anteriores no cambian.'),
  'precios:cambio': sola(
    'El precio nuevo rige en Vender y en la carta; las ventas anteriores no cambian.',
  ),
  'dias_sin_abrir:alta': sola('Ese día no queda pendiente ni avisa en Inicio.'),
};

/** En qué repercutió lo que se hizo: qué otras partes del sistema cambian por eso. */
export function repercusionDe(registro: RegistroDeAuditoria, nombres: Nombres): string[] {
  const regla = REGLAS[`${registro.tabla}:${registro.accion}`];
  if (!regla) return [];
  return regla(lectorDe(registro, nombres), registro).filter((frase): frase is string => !!frase);
}
