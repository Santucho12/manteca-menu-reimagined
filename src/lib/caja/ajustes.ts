import { z } from 'zod';
import { centavosDeCaja, esquemaTolerancia } from './esquemas';
import { esquemaDeHoras } from './turnos';

/** Horas de cierre, diferencia aceptada y diferencia grande en un solo formulario. */
export const esquemaDeAjustes = z
  .object({
    mediodia: z.string(),
    noche: z.string(),
    tolerancia: z.string(),
    diferenciaGrande: z.string(),
  })
  .superRefine((datos, contexto) => {
    const partes = [esquemaDeHoras.safeParse(datos), esquemaTolerancia.safeParse(datos)];
    for (const parte of partes) {
      for (const problema of parte.error?.issues ?? []) {
        contexto.addIssue({ code: 'custom', message: problema.message, path: problema.path });
      }
    }
    grandeValida(datos, contexto);
  });

// Una diferencia grande es mayor que cero y que la tolerancia: si no, todo lo que se acepta se avisaría.
function grandeValida(
  datos: { tolerancia: string; diferenciaGrande: string },
  contexto: z.RefinementCtx,
) {
  const grande = centavosDeCaja(datos.diferenciaGrande);
  const tolerancia = centavosDeCaja(datos.tolerancia) ?? 0;
  const problema = (message: string) =>
    contexto.addIssue({ code: 'custom', message, path: ['diferenciaGrande'] });
  if (!grande) problema('Escribí desde cuánto es una diferencia grande.');
  else if (grande <= tolerancia) problema('Tiene que ser mayor que la tolerancia.');
}

export type AjustesDeCaja = z.infer<typeof esquemaDeAjustes>;
