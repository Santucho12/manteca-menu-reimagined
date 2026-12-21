import { PencilLine } from 'lucide-react';
import { Aviso } from '@/components/bento/Pildoras';
import { formatearPesos } from '@/lib/plata';
import type { VentaEnCola } from '@/lib/vender/cola';

/** Arriba de la cuenta, cuál de las ventas sin mandar se está corrigiendo y por qué. */
export function CorrigiendoUna({ venta, dejar }: { venta: VentaEnCola; dejar: () => void }) {
  return (
    <div className="lg:col-span-2">
      <Aviso tono="amarillo" icono={PencilLine}>
        <p className="font-semibold">
          Estás corrigiendo una venta de {formatearPesos(venta.totalCentavos)}.
        </p>
        <p className="text-[13px]">{venta.rechazo} Los precios de abajo son los de hoy.</p>
        <button
          type="button"
          onClick={dejar}
          className="mt-1 text-[13px] font-semibold underline pointer-coarse:py-2"
        >
          Dejarla para después
        </button>
      </Aviso>
    </div>
  );
}
