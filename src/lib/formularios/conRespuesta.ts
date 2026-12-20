import { unstable_rethrow } from 'next/navigation';
import { fallo, type Resultado } from '../resultado';
import { SIN_INTERNET, SIN_RESPUESTA } from './mensajesDeConexion';

const hayInternet = () => typeof navigator === 'undefined' || navigator.onLine;

/**
 * Manda el pedido y, si no llega respuesta, lo dice en vez de quedarse callado (pedido 238). Lo que
 * se resuelve solo sin internet, como Vender, no cambia: acá se mira recién si el pedido falló.
 */
export async function conRespuesta<T>(
  pedido: () => Promise<Resultado<T>>,
  habiaInternet = hayInternet(),
): Promise<Resultado<T>> {
  try {
    return await pedido();
  } catch (error) {
    // Una acción que redirige, como el ingreso, termina con este error y Next lo tiene que ver.
    unstable_rethrow(error);
    return fallo(habiaInternet ? SIN_RESPUESTA : SIN_INTERNET);
  }
}
