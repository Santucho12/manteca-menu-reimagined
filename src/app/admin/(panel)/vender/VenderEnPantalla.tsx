'use client';

import { useState } from 'react';
import type { CategoriaParaVender } from '@/lib/vender/catalogo';
import type { Persona, VentaEnCola } from '@/lib/vender/cola';
import type { TipoParaVender } from '@/lib/vender/consultas';
import { Mostrador } from './Mostrador';
import { SinMandar } from './SinMandar';

type Props = { catalogo: CategoriaParaVender[]; tipos: TipoParaVender[]; quien: Persona };

/** El mostrador con las ventas sin mandar arriba: una rechazada se abre en la cuenta y se corrige. */
export function VenderEnPantalla({ catalogo, tipos, quien }: Props) {
  const [corrigiendo, setCorrigiendo] = useState<VentaEnCola | null>(null);
  const [armada, setArmada] = useState(false);
  return (
    <>
      <SinMandar
        quien={quien}
        corregir={setCorrigiendo}
        ocupada={armada}
        corrigiendo={corrigiendo?.clave}
      />
      <Mostrador
        key={corrigiendo?.clave ?? 'nueva'}
        catalogo={catalogo}
        tipos={tipos}
        quien={quien}
        corrigiendo={corrigiendo}
        alArmar={setArmada}
        dejarDeCorregir={() => setCorrigiendo(null)}
      />
    </>
  );
}
