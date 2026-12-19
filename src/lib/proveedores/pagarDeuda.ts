// Pagarle a un proveedor varias cosas juntas o un monto (Santiago, 2026-12-17, pedido 227). La base
// reparte de lo más viejo a lo más nuevo y deja por pagar lo que falta.
import { formatearPesos } from '../plata';
import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import type { MedioDePago } from '../gastos/esquemas';
import { hastaCuantoSaldo } from './saldoDeLaDeuda';

export type DatosDeLaDeuda = {
  proveedorId: string;
  /** Lo por pagar tildado. */
  ids: string[];
  montoCentavos: number;
  medioDePago: MedioDePago;
  fecha: string;
  comprobante?: string | null;
  creditoCentavos?: number;
  /** La del formulario: mandarlo dos veces no paga dos veces. */
  clave: string;
};

type ErrorDeLaBase = { code?: string; details?: string | null };

function mensajeDelError(error: ErrorDeLaBase): string {
  if (error.code === 'PG230')
    return `Le debés ${formatearPesos(Number(error.details))}: no le podés pagar más.`;
  if (error.code === 'PG231') return 'Algo de lo elegido ya no está por pagar. Volvé a abrirlo.';
  if (error.code === 'PG221') return 'No le alcanza el saldo a favor.';
  if (error.code === 'PG223') return hastaCuantoSaldo(Number(error.details));
  if (error.code === 'PU300') return 'No tenés permiso para hacer esto.';
  return 'No pudimos guardar el pago. Probá de nuevo.';
}

export async function pagarDeuda(
  cliente: Cliente,
  datos: DatosDeLaDeuda,
): Promise<Resultado<{ pagos: number }>> {
  const { data, error } = await cliente.rpc('proveedores_pagar_deuda', {
    datos: {
      proveedor_id: datos.proveedorId,
      ids: datos.ids,
      monto_centavos: datos.montoCentavos,
      medio_de_pago: datos.medioDePago,
      fecha: datos.fecha,
      comprobante: datos.comprobante ?? null,
      credito_centavos: datos.creditoCentavos ?? 0,
      clave: datos.clave,
    },
  });
  if (error) return fallo(mensajeDelError(error));
  return exito({ pagos: Number(data) });
}
