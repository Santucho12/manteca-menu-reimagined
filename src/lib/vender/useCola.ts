import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Resultado } from '../resultado';
import {
  leerCola,
  marcarRechazo,
  paraMandar,
  sacarDeLaCola,
  trasMandar,
  type VentaEnCola,
} from './cola';

const EVENTO_DE_LA_COLA = 'manteca:ventas-sin-mandar';
const CADA = 20_000;

/** Avisa que cambió la cola de este equipo: entró, salió o se marcó una venta. */
export const avisarDeLaCola = () => window.dispatchEvent(new Event(EVENTO_DE_LA_COLA));

export function sacarYAvisar(clave: string) {
  sacarDeLaCola(localStorage, clave);
  avisarDeLaCola();
}

type Vender = (venta: VentaEnCola) => Promise<Resultado<unknown>>;

/** Manda una y anota cómo le fue; devuelve por qué espera, si espera. */
async function mandarUna(venta: VentaEnCola, vender: Vender): Promise<string | null> {
  const resultado = await vender(venta).catch(() => null);
  const que = trasMandar(resultado);
  if (que === 'sacar') sacarDeLaCola(localStorage, venta.clave);
  if (!resultado || resultado.ok) return null;
  if (que === 'marcar') marcarRechazo(localStorage, venta.clave, resultado.mensaje);
  return que === 'esperar' ? resultado.mensaje : null;
}

// Una por una y todas: una rechazada no frena a las de atrás. La clave evita que se dupliquen.
async function mandarTodas(ventas: VentaEnCola[], vender: Vender): Promise<string | null> {
  let espera: string | null = null;
  for (const venta of ventas) espera = (await mandarUna(venta, vender)) ?? espera;
  return espera;
}

const AVISOS = ['online', EVENTO_DE_LA_COLA];

function useCadaTanto(probar: () => void) {
  useEffect(() => {
    const primera = setTimeout(probar, 0);
    const reloj = setInterval(probar, CADA);
    AVISOS.forEach((aviso) => window.addEventListener(aviso, probar));
    return () => {
      clearTimeout(primera);
      clearInterval(reloj);
      AVISOS.forEach((aviso) => window.removeEventListener(aviso, probar));
    };
  }, [probar]);
}

type Elegir = (cola: VentaEnCola[]) => VentaEnCola[];

/** Una tanda a la vez: mientras una va, la otra solo relee la cola. */
function useTanda(vender: Vender, alLeer: (cola: VentaEnCola[]) => void) {
  const enCurso = useRef(false);
  return useCallback(
    async (elegir: Elegir): Promise<string | null> => {
      const ventas = elegir(leerCola(localStorage));
      if (enCurso.current || !ventas.length || !navigator.onLine) return null;
      enCurso.current = true;
      const espera = await mandarTodas(ventas, vender);
      enCurso.current = false;
      alLeer(leerCola(localStorage));
      return espera;
    },
    [alLeer, vender],
  );
}

/** Las ventas que quedaron en este equipo: se mandan solas al volver internet (pedidos 102 y 239). */
export function useCola(quienId: string, vender: Vender) {
  const router = useRouter();
  const [cola, setCola] = useState<VentaEnCola[]>([]);
  const [espera, setEspera] = useState<string | null>(null);
  const tanda = useTanda(vender, setCola);
  const mandar = useCallback(
    async (elegir: Elegir) => {
      const antes = leerCola(localStorage);
      setCola(antes);
      setEspera(await tanda(elegir));
      if (leerCola(localStorage).length < antes.length) router.refresh();
    },
    [router, tanda],
  );
  const probar = useCallback(() => void mandar((c) => paraMandar(c, quienId)), [mandar, quienId]);
  useCadaTanto(probar);
  return { cola, espera, mandarEsta: (venta: VentaEnCola) => void mandar(() => [venta]) };
}
