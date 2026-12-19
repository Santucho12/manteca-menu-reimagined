'use server';

import { ejecutarAccion } from '@/lib/acceso/servidor';
import {
  anotarMovimiento,
  anularCierre,
  anularMovimiento,
  cambiarHorasDeCierre,
  cambiarDiferenciaGrande,
  cambiarTolerancia,
  editarCierre,
  guardarCierre,
} from '@/lib/caja/escritura';
import {
  centavosDeCaja,
  esquemaAnulacionDeCierre,
  esquemaCierre,
  esquemaEdicion,
  esquemaSinAbrir,
  esquemaDiferenciaGrande,
  esquemaTolerancia,
} from '@/lib/caja/esquemas';
import { esquemaAnulacionDeMovimiento, esquemaMovimiento } from '@/lib/caja/movimientos';
import { marcarSinAbrir } from '@/lib/caja/sinAbrir';
import { esquemaDeHoras } from '@/lib/caja/turnos';

// Caja y Admin: el cierre queda a nombre de quien tiene la sesion, la base no deja elegir.
export async function guardarCierreDesdeElPanel(datos: unknown) {
  return ejecutarAccion('caja', esquemaCierre, datos, ({ cliente }, cierre) =>
    guardarCierre(cliente, cierre),
  );
}

// Solo el admin corrige un cierre guardado: Caja podria acomodarlo despues de ver la diferencia.
export async function editarCierreDesdeElPanel(datos: unknown) {
  return ejecutarAccion('encargado', esquemaEdicion, datos, ({ cliente }, { id, ...cierre }) =>
    editarCierre(cliente, id, cierre),
  );
}

export async function anularCierreDesdeElPanel(datos: unknown) {
  return ejecutarAccion(
    'encargado',
    esquemaAnulacionDeCierre,
    datos,
    ({ cliente }, { id, motivo }) => anularCierre(cliente, id, motivo),
  );
}

// Solo el admin dice que el local no abrio un dia, o lo deshace.
export async function marcarSinAbrirDesdeElPanel(datos: unknown) {
  return ejecutarAccion('encargado', esquemaSinAbrir, datos, ({ cliente }, { fecha, marcar }) =>
    marcarSinAbrir(cliente, fecha, marcar),
  );
}

export async function cambiarToleranciaDesdeElPanel(datos: unknown) {
  return ejecutarAccion('admin', esquemaTolerancia, datos, ({ cliente }, { tolerancia }) =>
    cambiarTolerancia(cliente, centavosDeCaja(tolerancia)!),
  );
}

export async function cambiarDiferenciaGrandeDesdeElPanel(datos: unknown) {
  return ejecutarAccion('admin', esquemaDiferenciaGrande, datos, ({ cliente }, d) =>
    cambiarDiferenciaGrande(cliente, centavosDeCaja(d.diferenciaGrande)!),
  );
}

// Solo el admin cambia a qué hora se traba el mostrador para cada cierre.
export async function cambiarHorasDesdeElPanel(datos: unknown) {
  return ejecutarAccion('admin', esquemaDeHoras, datos, ({ cliente }, horas) =>
    cambiarHorasDeCierre(cliente, horas),
  );
}

// Caja y Admin anotan retiros, ingresos y gastos de la caja en el turno (pedido 105).
export async function anotarMovimientoDesdeElPanel(datos: unknown) {
  return ejecutarAccion('caja', esquemaMovimiento, datos, ({ cliente }, movimiento) =>
    anotarMovimiento(cliente, movimiento),
  );
}

// Quien lo anotó o el admin puede anularlo antes del cierre.
export async function anularMovimientoDesdeElPanel(datos: unknown) {
  return ejecutarAccion(
    'caja',
    esquemaAnulacionDeMovimiento,
    datos,
    ({ cliente }, { id, motivo }) => anularMovimiento(cliente, id, motivo),
  );
}
