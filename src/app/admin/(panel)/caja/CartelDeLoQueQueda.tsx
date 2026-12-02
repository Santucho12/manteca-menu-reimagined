'use client';

import { Info } from 'lucide-react';
import { useWatch, type Control } from 'react-hook-form';
import { Aviso } from '@/components/bento/Pildoras';
import type { DatosDeCierre } from '@/lib/caja/esquemas';
import { avisoDeLoQueQueda } from '@/lib/caja/quedaQueSigue';

/** Si lo que queda no es lo contado, dice qué quiere decir: no frena el guardado. */
export function CartelDeLoQueQueda({ control }: { control: Control<DatosDeCierre> }) {
  const efectivo = useWatch({ control, name: 'efectivo' }) ?? '';
  const queda = useWatch({ control, name: 'quedaEnCaja' }) ?? '';
  const aviso = avisoDeLoQueQueda(efectivo, queda);
  if (!aviso) return null;
  return (
    <div role="status" className="mt-4">
      <Aviso tono="naranja" icono={Info}>
        {aviso}
      </Aviso>
    </div>
  );
}
