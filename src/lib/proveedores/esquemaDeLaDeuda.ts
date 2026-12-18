// El formulario de Pagar deuda (pedido 227): el mismo esquema en la ventana y en el servidor.
import { z } from 'zod';
import { MEDIOS_DE_PAGO } from '../gastos/esquemas';
import { centavosDeMonto } from '../gastos/plata';
import type { DatosDeLaDeuda } from './pagarDeuda';

const enPesos = (escrito: string | undefined) => centavosDeMonto(escrito ?? '') ?? 0;

export const esquemaDeLaDeuda = (hoy: string) =>
  z.object({
    proveedorId: z.uuid(),
    ids: z.array(z.uuid()).min(1, 'Tildá lo que pagás.'),
    monto: z.string().refine((m) => enPesos(m) > 0, 'Escribí cuánto le pagás.'),
    credito: z
      .string()
      .optional()
      .refine((c) => !c?.trim() || centavosDeMonto(c) !== undefined, 'Escribí el monto en pesos.'),
    medioDePago: z.enum(MEDIOS_DE_PAGO, 'Elegí cómo se pagó.'),
    fecha: z.string().refine((f) => f <= hoy, 'El pago no puede ser de una fecha que no llegó.'),
    comprobante: z.string().max(100).optional(),
    clave: z.uuid(),
  });

export type FormularioDeLaDeuda = z.input<ReturnType<typeof esquemaDeLaDeuda>>;

export function datosDeLaDeuda(
  datos: z.output<ReturnType<typeof esquemaDeLaDeuda>>,
): DatosDeLaDeuda {
  return {
    proveedorId: datos.proveedorId,
    ids: datos.ids,
    montoCentavos: enPesos(datos.monto),
    creditoCentavos: enPesos(datos.credito),
    medioDePago: datos.medioDePago,
    fecha: datos.fecha,
    comprobante: datos.comprobante?.trim() || null,
    clave: datos.clave,
  };
}
