import Image from 'next/image';
import { cn } from '@/lib/utils';

// El logo de Manteca en dorado sobre blanco (Santiago, 2026-10-26).
const TAMANOS = {
  lateral: {
    caja: 'flex flex-col items-center',
    recuadro: '',
    logo: 'w-[116px]',
    lema: null,
  },
  barra: {
    caja: 'flex items-center',
    recuadro: 'px-2.5 py-1.5 rounded-lg',
    logo: 'w-[96px]',
    lema: null,
  },
  // El acceso lleva el logo solo (pedido 177).
  ingreso: {
    caja: 'flex flex-col items-center text-center',
    recuadro: '',
    logo: 'w-[170px]',
    lema: null,
  },
} as const;

/** El logo de Manteca sobre blanco. Para el lector es una sola imagen. */
export function Marca({ tamano }: { tamano: keyof typeof TAMANOS }) {
  const { caja, recuadro, logo, lema } = TAMANOS[tamano];
  return (
    <div role="img" aria-label="Manteca" className={caja}>
      <div className={recuadro}>
        <Image
          src="/menu/logo-oscuro.png"
          alt=""
          width={480}
          height={152}
          className={cn('h-auto', logo)}
          priority
        />
      </div>
      {lema ? <p className={lema}>Sistema de gestión</p> : null}
    </div>
  );
}
