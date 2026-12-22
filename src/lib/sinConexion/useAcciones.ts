'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Resultado } from '../resultado';
import { leerCola, paraMandar } from '../vender/cola';
import {
  descartar,
  leerAcciones,
  marcarRechazoDeAccion,
  paraMandarAcciones,
  sacarAccion,
  trasMandarAccion,
  type AccionEnCola,
} from './colaDeAcciones';
import { EVENTO_DE_ACCIONES } from './conCola';

export type Mandar = (accion: AccionEnCola) => Promise<Resultado<unknown>>;
const CADA = 20_000;
const AVISOS = ['online', EVENTO_DE_ACCIONES];

async function mandarUna(accion: AccionEnCola, mandar: Mandar) {
  const resultado = await mandar(accion).catch(() => null);
  const que = trasMandarAccion(resultado);
  if (que === 'sacar') sacarAccion(localStorage, accion.id);
  if (que === 'marcar' && resultado && !resultado.ok)
    marcarRechazoDeAccion(localStorage, accion.id, resultado.mensaje);
  return que;
}

// Primero las ventas: un cierre que llega antes que sus ventas las dejaría afuera.
const esperanVentas = (quienId: string) => paraMandar(leerCola(localStorage), quienId).length > 0;

/** En orden: la que espera frena a las de atrás, que pueden depender de ella. */
async function mandarEnOrden(quienId: string, mandar: Mandar) {
  let mandadas = 0;
  for (const accion of paraMandarAcciones(leerAcciones(localStorage), quienId)) {
    const que = await mandarUna(accion, mandar);
    if (que === 'esperar') break;
    mandadas += 1;
  }
  return mandadas;
}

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

/** Lo guardado en este equipo sin internet: se manda solo al volver (pedido 248). */
export function useAcciones(quienId: string, mandar: Mandar) {
  const router = useRouter();
  const [cola, setCola] = useState<AccionEnCola[]>([]);
  const [esperaVentas, setEsperaVentas] = useState(false);
  const enCurso = useRef(false);
  const probar = useCallback(async () => {
    setCola(leerAcciones(localStorage));
    setEsperaVentas(esperanVentas(quienId));
    if (enCurso.current || !navigator.onLine || esperanVentas(quienId)) return;
    enCurso.current = true;
    const mandadas = await mandarEnOrden(quienId, mandar);
    enCurso.current = false;
    setCola(leerAcciones(localStorage));
    if (mandadas) router.refresh();
  }, [mandar, quienId, router]);
  useCadaTanto(probar);
  const sacar = (id: string) => (descartar(localStorage, id), setCola(leerAcciones(localStorage)));
  return { cola, esperaVentas, descartar: sacar };
}
