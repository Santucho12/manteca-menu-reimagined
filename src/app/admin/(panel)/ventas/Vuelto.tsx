'use client';

import { Coins } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Entrada } from '@/components/bento/Campos';
import { Ventana } from '@/components/bento/Ventana';
import { formatearPesos } from '@/lib/plata';
import { useCuentaRegresiva, useMouseSobreLaVentana } from '@/lib/vender/cuentaRegresiva';
import { vueltoParaMostrar } from '@/lib/vender/vuelto';

// Si nadie la toca, la ventana se va sola: la venta ya está guardada. Con el mouse encima, o
// una vez que se la tocó, la cuenta se frena.
const SE_VA_EN = 5;

/** El contador a la vista: los segundos que quedan y una barra que se vacía. */
function Contador({ restantes, pausada }: { restantes: number; pausada: boolean }) {
  return (
    <div className="space-y-1.5" aria-live="off">
      <p className="flex items-center justify-between text-[13px] font-semibold text-slate-500">
        <span>{pausada ? 'En pausa' : 'Se cierra sola'}</span>
        <span className="tabular-nums text-slate-900">{restantes} s</span>
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-emerald-500 transition-[width] duration-1000 ease-linear"
          style={{ width: `${(restantes / SE_VA_EN) * 100}%` }}
        />
      </div>
    </div>
  );
}

/** Después de cobrar en efectivo: con cuánto pagó y cuánto hay que darle de vuelto. */
export function Vuelto({ efectivoCentavos }: { efectivoCentavos: number | null }) {
  const router = useRouter();
  const ruta = usePathname();
  const [pagaron, setPagaron] = useState('');
  const [tocada, setTocada] = useState(false);
  const encima = useMouseSobreLaVentana();
  const pausada = tocada || encima;
  const restantes = useCuentaRegresiva(SE_VA_EN, pausada);
  const cerrar = () => router.replace(ruta, { scroll: false });
  useEffect(() => {
    if (efectivoCentavos && restantes === 0) router.replace(ruta, { scroll: false });
  }, [efectivoCentavos, restantes, router, ruta]);
  if (!efectivoCentavos) return null;
  const vuelto = vueltoParaMostrar(efectivoCentavos, pagaron);
  return (
    <Ventana abierta cerrar={cerrar} titulo="Calcular vuelto" icono={Coins} tono="bien">
      <div className="space-y-5" onPointerDown={() => setTocada(true)}>
        <Contador restantes={restantes} pausada={pausada} />
        <div className="rounded-3xl bg-slate-50 p-5">
          <p className="text-[13px] text-slate-500">En efectivo</p>
          <p className="font-display text-4xl font-bold tracking-tight tabular-nums">
            {formatearPesos(efectivoCentavos)}
          </p>
        </div>
        <Entrada
          id="paga-con"
          etiqueta="Con cuánto pagó"
          prefijo="$"
          inputMode="decimal"
          value={pagaron}
          onFocus={() => setTocada(true)}
          onChange={(e) => setPagaron(e.target.value)}
        />
        {vuelto && 'vueltoCentavos' in vuelto ? (
          <div className="rounded-3xl bg-emerald-600 p-5 text-white shadow-[0_18px_40px_-18px_rgba(5,150,105,0.8)]">
            <p className="text-[13px] text-white/75">Vuelto</p>
            <p className="font-display text-5xl font-bold tracking-tight tabular-nums">
              {formatearPesos(vuelto.vueltoCentavos)}
            </p>
          </div>
        ) : null}
        {vuelto && 'faltaCentavos' in vuelto ? (
          <p className="rounded-3xl bg-rose-50 p-5 text-lg font-bold text-rose-700">
            Faltan {formatearPesos(vuelto.faltaCentavos)}
          </p>
        ) : null}
      </div>
    </Ventana>
  );
}
