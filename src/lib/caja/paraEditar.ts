import { montoParaEditar } from '../gastos/plata';
import type { Cierre } from './consultas';
import type { DatosDeCierre } from './esquemas';

type DeUnCierre = Pick<
  Cierre,
  | 'fecha'
  | 'turno'
  | 'fondoInicialCentavos'
  | 'quedaEnCajaCentavos'
  | 'comentario'
  | 'declarados'
  | 'retiros'
  | 'ingresos'
  | 'gastos'
  | 'controles'
>;

// Un medio sin ventas se deja vacio, como lo escribe la persona.
const monto = (centavos: number) => (centavos === 0 ? '' : montoParaEditar(centavos));

const retiroParaEditar = (r: DeUnCierre['retiros'][number]) => ({
  monto: montoParaEditar(r.monto_centavos),
  quien: r.quien,
  movimientoId: r.movimiento_id ?? '',
});

const ingresoParaEditar = (i: DeUnCierre['ingresos'][number]) => ({
  monto: montoParaEditar(i.monto_centavos),
  detalle: i.detalle,
  movimientoId: i.movimiento_id ?? '',
});

const gastoParaEditar = (g: DeUnCierre['gastos'][number]) => ({
  monto: montoParaEditar(g.monto_centavos),
  descripcion: g.descripcion ?? '',
  categoriaId: g.categoria_id,
  gastoId: g.id,
});

// Cada renglon conserva lo anotado de donde vino, y cada gasto su id y su categoria (pedido 105).
const salidasParaEditar = (cierre: Pick<DeUnCierre, 'retiros' | 'ingresos' | 'gastos'>) => ({
  retiros: cierre.retiros.map(retiroParaEditar),
  ingresos: cierre.ingresos.map(ingresoParaEditar),
  gastos: cierre.gastos.filter((g) => !g.anulado).map(gastoParaEditar),
  vistos: [],
});

const controlParaEditar = (c: DeUnCierre['controles'][number]) => ({
  canalId: c.canalId,
  total: montoParaEditar(c.anotadoCentavos),
  cantidad: c.cantidadAnotada === null ? '' : String(c.cantidadAnotada),
});

/** El formulario de un cierre ya guardado: lo declarado, sus retiros y sus gastos sin anular. */
export function datosParaEditar(cierre: DeUnCierre): DatosDeCierre {
  const { declarados } = cierre;
  return {
    fecha: cierre.fecha,
    turno: cierre.turno === 1 ? '1' : '2',
    fondoInicial: montoParaEditar(cierre.fondoInicialCentavos),
    efectivo: montoParaEditar(declarados.efectivo),
    credito: monto(declarados.credito),
    debito: monto(declarados.debito),
    qr: monto(declarados.qr),
    transferencia: monto(declarados.transferencia),
    quedaEnCaja: montoParaEditar(cierre.quedaEnCajaCentavos),
    comentario: cierre.comentario ?? '',
    ...salidasParaEditar(cierre),
    controles: cierre.controles.map(controlParaEditar),
  };
}
