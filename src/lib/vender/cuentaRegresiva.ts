'use client';

import { useEffect, useState } from 'react';

/** Un segundo menos de la cuenta, salvo que esté en pausa; nunca baja de cero. */
export const restarSegundo = (restantes: number, pausada: boolean): number =>
  pausada ? restantes : Math.max(0, restantes - 1);

/** Una cuenta regresiva en segundos que se frena mientras `pausada` sea verdadera. */
export function useCuentaRegresiva(segundos: number, pausada: boolean): number {
  const [restantes, setRestantes] = useState(segundos);
  useEffect(() => {
    const reloj = setInterval(() => setRestantes((r) => restarSegundo(r, pausada)), 1000);
    return () => clearInterval(reloj);
  }, [pausada]);
  return restantes;
}

/** Verdadero mientras el mouse está sobre alguna ventana abierta. */
export function useMouseSobreLaVentana(): boolean {
  const [encima, setEncima] = useState(false);
  useEffect(() => {
    const mirar = (e: MouseEvent) =>
      setEncima(Boolean((e.target as Element | null)?.closest('[role="dialog"]')));
    document.addEventListener('mouseover', mirar);
    return () => document.removeEventListener('mouseover', mirar);
  }, []);
  return encima;
}
