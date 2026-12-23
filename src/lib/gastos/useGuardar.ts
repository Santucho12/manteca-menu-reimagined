import { useState } from 'react';
import { toast } from 'sonner';
import { conRespuesta } from '../formularios/conRespuesta';
import { useUnaVez } from '../formularios/useUnaVez';
import type { Resultado } from '../resultado';
import { esEnCola, type EnCola } from '../sinConexion/colaDeAcciones';
import { AVISO_EN_COLA } from '../sinConexion/textosDeLaCola';

/**
 * Guarda una vez por clic; si no se pudo, deja el mensaje para la persona. Si quedó guardado en el
 * equipo sin internet (pedido 248), lo avisa y sigue con alEncolar, que no tiene lo que devuelve la
 * base.
 */
export function useGuardar<T, R>(
  guardar: (datos: T) => Promise<Resultado<R>>,
  alGuardar: (respuesta: Exclude<R, EnCola>) => void,
  alEncolar?: () => void,
) {
  const [mensaje, setMensaje] = useState<string | null>(null);
  const { enviando, unaVez } = useUnaVez();
  const enviar = (datos: T) =>
    unaVez(async () => {
      const resultado = await conRespuesta(() => guardar(datos));
      setMensaje(resultado.ok ? null : resultado.mensaje);
      if (!resultado.ok) return;
      if (!esEnCola(resultado.datos)) return alGuardar(resultado.datos as Exclude<R, EnCola>);
      toast.success(AVISO_EN_COLA);
      alEncolar?.();
    });
  return { mensaje, enviando, enviar };
}
