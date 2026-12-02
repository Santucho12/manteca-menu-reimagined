'use client';

import { useEffect, useRef } from 'react';
import { useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import type { DatosDeCierre } from '@/lib/caja/esquemas';
import { quedaQueSigue } from '@/lib/caja/quedaQueSigue';

/** Mientras se escribe el efectivo contado, Queda en caja lo sigue, salvo que se lo cambie a mano. */
export function useQuedaQueSigue(
  control: Control<DatosDeCierre>,
  setValue: UseFormSetValue<DatosDeCierre>,
) {
  const efectivo = useWatch({ control, name: 'efectivo' }) ?? '';
  const queda = useWatch({ control, name: 'quedaEnCaja' }) ?? '';
  const contadoAntes = useRef(efectivo);
  useEffect(() => {
    if (efectivo === contadoAntes.current) return;
    const nueva = quedaQueSigue(queda, contadoAntes.current, efectivo);
    contadoAntes.current = efectivo;
    if (nueva !== queda) setValue('quedaEnCaja', nueva, { shouldValidate: true });
  }, [efectivo, queda, setValue]);
}
