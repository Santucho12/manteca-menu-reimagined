import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { conRespuesta } from '../formularios/conRespuesta';
import { useUnaVez } from '../formularios/useUnaVez';
import type { Resultado } from '../resultado';

type Estado = { listo: string | null; error: string | null };

/**
 * Guarda una vez, deja escrito si salio bien o por que no, y recarga los numeros. Mientras llegan
 * los nuevos, `recalculando`; recien despues dice que guardo (Santiago, 2026-11-28).
 */
export function useGuardarConAviso<T>(
  guardar: (datos: T) => Promise<Resultado<unknown>>,
  listo: string,
) {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>({ listo: null, error: null });
  const [recalculando, startTransition] = useTransition();
  const { enviando, unaVez } = useUnaVez();
  const enviar = (datos: T) =>
    unaVez(async () => {
      const resultado = await conRespuesta(() => guardar(datos));
      setEstado(resultado.ok ? { listo, error: null } : { listo: null, error: resultado.mensaje });
      if (resultado.ok) startTransition(() => router.refresh());
    });
  return { ...estado, listo: recalculando ? null : estado.listo, recalculando, enviando, enviar };
}
