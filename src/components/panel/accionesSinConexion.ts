import {
  anotarMovimientoDesdeElPanel,
  guardarCierreDesdeElPanel,
} from '@/app/admin/(panel)/caja/acciones';
import { cargarComprasDesdeElPanel } from '@/app/admin/(panel)/compras/acciones';
import { cargarGastoDesdeElPanel, pagarDesdeElPanel } from '@/app/admin/(panel)/gastos/acciones';
import {
  anularVentaDesdeElPanel,
  editarVentaDesdeElPanel,
} from '@/app/admin/(panel)/ventas/acciones';
import type { Resultado } from '@/lib/resultado';
import type { AccionEnCola, NombreDeAccion } from '@/lib/sinConexion/colaDeAcciones';

// La acción de cada cosa que se puede cargar sin internet: al volver, se manda con la misma de siempre.
const ACCIONES: Record<NombreDeAccion, (datos: unknown) => Promise<Resultado<unknown>>> = {
  cargarGasto: cargarGastoDesdeElPanel,
  pagar: pagarDesdeElPanel,
  cargarCompras: cargarComprasDesdeElPanel,
  anotarMovimiento: anotarMovimientoDesdeElPanel,
  guardarCierre: guardarCierreDesdeElPanel,
  anularVenta: anularVentaDesdeElPanel,
  editarVenta: editarVentaDesdeElPanel,
};

export const mandarAccion = (accion: AccionEnCola) => ACCIONES[accion.nombre](accion.datos);
