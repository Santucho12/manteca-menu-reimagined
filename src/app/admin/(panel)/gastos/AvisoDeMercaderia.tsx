'use client';

import { CircleAlert } from 'lucide-react';
import Link from 'next/link';
import { useWatch, type Control } from 'react-hook-form';
import { Aviso } from '@/components/bento/Pildoras';
import type { DatosDeCarga } from '@/lib/gastos/esquemas';
import { enlaceACargarConLoQueVino } from '@/lib/gastos/proveedor';

const ENLACE = 'font-semibold underline underline-offset-4';

/** Con Mercadería: así no se actualiza ningún precio; con lo que vino, sí (pedido 118). */
export function AvisoDeMercaderia({
  control,
  texto,
}: {
  control: Control<DatosDeCarga>;
  texto: string;
}) {
  const [proveedorId, fecha] = useWatch({ control, name: ['proveedorId', 'fecha'] });
  return (
    <Aviso tono="naranja" icono={CircleAlert}>
      {texto}{' '}
      <Link href={enlaceACargarConLoQueVino({ proveedorId, fecha })} className={ENLACE}>
        Cargar con lo que vino
      </Link>
    </Aviso>
  );
}
