'use client';

import { WifiOff } from 'lucide-react';
import { Aviso } from '@/components/bento/Pildoras';
import { formatearPesos } from '@/lib/plata';
import { paraMandar, type Persona, type VentaEnCola } from '@/lib/vender/cola';
import { useCola } from '@/lib/vender/useCola';
import { venderDesdeElMostrador } from './acciones';
import { VentaSinMandar } from './VentaSinMandar';

type Props = {
  quien: Persona;
  /** Abre la venta en la cuenta. Fuera de Vender no hay cuenta: desde ahí se va a Vender. */
  corregir?: (venta: VentaEnCola) => void;
  /** Ya hay una cuenta armada. */
  ocupada?: boolean;
  /** La que se está corrigiendo, que no se muestra. */
  corrigiendo?: string | undefined;
  nota?: string;
};

/** Las ventas cobradas que no llegaron: las que se mandan solas y las que alguien tiene que ver. */
export function SinMandar({ quien, corregir, ocupada = false, corrigiendo, nota }: Props) {
  const { cola, espera, mandarEsta } = useCola(quien.id, venderDesdeElMostrador);
  const visibles = cola.filter((v) => v.clave !== corrigiendo);
  if (visibles.length === 0) return null;
  const total = visibles.reduce((s, v) => s + v.totalCentavos, 0);
  return (
    <Aviso tono="mal" icono={WifiOff}>
      <p className="font-semibold">
        {visibles.length} {visibles.length === 1 ? 'venta' : 'ventas'} sin mandar (
        {formatearPesos(total)})
      </p>
      {paraMandar(visibles, quien.id).length > 0 ? (
        <p className="text-[13px]">
          Quedaron en este equipo y se mandan solas cuando vuelve internet.
        </p>
      ) : null}
      {nota ? <p className="text-[13px]">{nota}</p> : null}
      {espera ? <p className="mt-1 text-[13px] font-semibold">{espera}</p> : null}
      <ul className="mt-3 space-y-2">
        {visibles.map((venta) => (
          <VentaSinMandar
            key={venta.clave}
            venta={venta}
            quien={quien}
            ocupada={ocupada}
            corregir={corregir}
            mandar={() => mandarEsta(venta)}
          />
        ))}
      </ul>
    </Aviso>
  );
}
