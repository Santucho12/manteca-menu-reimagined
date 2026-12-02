'use client';

import { WifiOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Aviso } from '@/components/bento/Pildoras';
import { formatearPesos } from '@/lib/plata';
import { leerCola, sacarDeLaCola, type VentaEnCola } from '@/lib/vender/cola';
import { venderDesdeElMostrador } from './acciones';

const CADA = 20_000;

// Manda una por una; la clave hace que la base no la duplique si ya había llegado.
async function mandarLaCola(): Promise<string | null> {
  for (const venta of leerCola(localStorage)) {
    const resultado = await venderDesdeElMostrador(venta).catch(() => null);
    if (!resultado) return null;
    if (!resultado.ok) return resultado.mensaje;
    sacarDeLaCola(localStorage, venta.clave);
  }
  return null;
}

/** Las ventas cobradas sin conexión: se mandan solas al volver internet y, mientras, se avisan. */
export function SinMandar() {
  const router = useRouter();
  const [cola, setCola] = useState<VentaEnCola[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const probar = async () => {
      if (leerCola(localStorage).length && navigator.onLine) {
        setError(await mandarLaCola());
        router.refresh();
      }
      setCola(leerCola(localStorage));
    };
    void probar();
    const reloj = setInterval(probar, CADA);
    window.addEventListener('online', probar);
    return () => {
      clearInterval(reloj);
      window.removeEventListener('online', probar);
    };
  }, [router]);
  if (cola.length === 0) return null;
  const total = cola.reduce((s, v) => s + v.totalCentavos, 0);
  return (
    <Aviso tono="mal" icono={WifiOff}>
      <p className="font-semibold">
        {cola.length} {cola.length === 1 ? 'venta' : 'ventas'} sin mandar ({formatearPesos(total)})
      </p>
      <p className="text-[13px]">
        Quedaron en este equipo y se mandan solas cuando vuelve internet. No cierres esta pestaña.
      </p>
      {error ? <p className="mt-1 text-[13px] font-semibold">{error}</p> : null}
    </Aviso>
  );
}
