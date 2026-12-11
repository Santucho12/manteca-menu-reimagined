import { z } from 'zod';
import { centavosDeMonto } from '../gastos/plata';
import { mensajeDe } from '../gastos/escritura';
import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';

// Notas de crédito de proveedores (Santiago, 2026-12-10, pedido 220): quedan como saldo a favor
// y restan en Mercadería el mes en que llegan.

export const esquemaNotaDeCredito = (hoy: string) =>
  z.object({
    proveedorId: z.uuid(),
    fecha: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Elegí la fecha.')
      .refine((dia) => dia <= hoy, 'La fecha no puede ser futura.'),
    monto: z
      .string()
      .refine((escrito) => (centavosDeMonto(escrito) ?? 0) > 0, 'Escribí el monto de la nota.'),
    comprobante: z.string().trim().max(60, 'Hasta 60 caracteres.'),
  });
export type DatosDeNotaDeCredito = z.infer<ReturnType<typeof esquemaNotaDeCredito>>;

/** La nota, como un gasto de Mercadería en negativo: lo hace la base, en una transacción. */
export async function cargarNotaDeCredito(
  cliente: Cliente,
  datos: DatosDeNotaDeCredito,
): Promise<Resultado> {
  const { error } = await cliente.rpc('notas_de_credito_cargar', {
    datos: {
      proveedor_id: datos.proveedorId,
      fecha: datos.fecha,
      monto_centavos: centavosDeMonto(datos.monto)!,
      comprobante: datos.comprobante,
    },
  });
  return error ? fallo(mensajeDe(error)) : exito(undefined);
}

/** El saldo a favor de cada proveedor que tiene: lo de sus notas menos lo ya usado. */
export async function saldosAFavor(cliente: Cliente): Promise<Map<string, number>> {
  const { data, error } = await cliente.rpc('saldos_a_favor');
  if (error) throw new Error(`No pudimos leer los saldos a favor: ${error.message}`);
  return new Map((data ?? []).map((f) => [f.proveedor_id, Number(f.saldo_centavos)]));
}
