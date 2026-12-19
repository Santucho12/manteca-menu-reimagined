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

export type NotaDeCredito = {
  id: string;
  fecha: string;
  proveedorId: string;
  proveedor: string;
  numero: string | null;
  montoCentavos: number;
};

/** Las notas de crédito sin anular, de la más nueva a la más vieja. */
export async function listarNotasDeCredito(cliente: Cliente): Promise<NotaDeCredito[]> {
  const { data, error } = await cliente
    .from('gastos')
    .select('id, fecha, proveedor_id, comprobante, monto_centavos, proveedores(nombre)')
    .eq('es_nota_de_credito', true)
    .eq('anulado', false)
    .order('fecha', { ascending: false })
    .limit(500);
  if (error) throw new Error(`No pudimos leer las notas de crédito: ${error.message}`);
  return data.map((n) => ({
    id: n.id,
    fecha: n.fecha,
    proveedorId: n.proveedor_id ?? '',
    proveedor: n.proveedores?.nombre ?? '',
    numero: n.comprobante,
    montoCentavos: -n.monto_centavos,
  }));
}

/** El saldo a favor de cada proveedor que tiene: lo de sus notas menos lo ya usado. */
export async function saldosAFavor(cliente: Cliente): Promise<Map<string, number>> {
  const { data, error } = await cliente.rpc('saldos_a_favor');
  if (error) throw new Error(`No pudimos leer los saldos a favor: ${error.message}`);
  return new Map((data ?? []).map((f) => [f.proveedor_id, Number(f.saldo_centavos)]));
}

export type SaldoParaPagar = { usableCentavos: number; deSuNotaCentavos: number };

/**
 * De cada cosa por pagar, cuánto del saldo a favor se le puede usar y cuánto no, por ser la nota de
 * crédito de esa misma compra (Santiago, 2026-12-19, pedido 233).
 */
export async function saldosParaPagar(cliente: Cliente): Promise<Map<string, SaldoParaPagar>> {
  const { data, error } = await cliente.rpc('saldos_para_pagar');
  if (error) throw new Error(`No pudimos leer los saldos a favor: ${error.message}`);
  return new Map(
    (data ?? []).map((s) => [
      s.por_pagar_id,
      {
        usableCentavos: Number(s.usable_centavos),
        deSuNotaCentavos: Number(s.de_su_nota_centavos),
      },
    ]),
  );
}
