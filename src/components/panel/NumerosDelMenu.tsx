'use client';

import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { numeroDeLasSecciones, type AvisoDelMarco } from '@/lib/acceso/marco';
import { useDescartadosDeHoy } from '@/lib/inicio/useDescartados';

const Avisos = createContext<AvisoDelMarco[]>([]);

type Props = { avisos: Promise<AvisoDelMarco[]> | null; children: ReactNode };

/**
 * Los números del menú se cargan aparte (pedido 243): la pantalla sale enseguida y ellos aparecen
 * cuando están. Mientras llegan los nuevos quedan los de antes, así no parpadean.
 */
export function NumerosDelMenu({ avisos, children }: Props) {
  const [leidos, setLeidos] = useState<AvisoDelMarco[]>([]);
  useEffect(() => {
    let vigente = true;
    // Si no se pudieron leer quedan los de antes: no se corta la pantalla por un número.
    avisos?.then(
      (nuevos) => {
        if (vigente) setLeidos(nuevos);
      },
      () => undefined,
    );
    return () => {
      vigente = false;
    };
  }, [avisos]);
  return <Avisos value={leidos}>{children}</Avisos>;
}

/** Cuánto hay para atender en esas secciones, sin lo eliminado hoy en Inicio. */
export function useNumeroDe(claves: string[]): number | null {
  const avisos = use(Avisos);
  const { descartados, hoy } = useDescartadosDeHoy();
  return numeroDeLasSecciones(avisos, claves, descartados, hoy);
}
