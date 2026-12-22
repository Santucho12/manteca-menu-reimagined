'use client';

import { WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { textoSinConexion } from '@/lib/sinConexion/aviso';
import { useConexion } from '@/lib/sinConexion/useConexion';

/**
 * Registra el trabajador del navegador que guarda el panel y, sin internet, avisa arriba de qué
 * hora es lo que se ve o desde cuándo no hay conexión (pedido 247).
 */
export function AvisoSinConexion({ generadoEn }: { generadoEn: string }) {
  const conexion = useConexion();
  useEffect(() => {
    navigator.serviceWorker?.register('/sw.js', { scope: '/admin/' }).catch(() => undefined);
  }, []);
  if (conexion.enLinea) return null;
  const { titulo, detalle } = textoSinConexion({
    abiertaSinConexion: conexion.abiertaSinConexion,
    desde: conexion.cortadaEn ?? generadoEn,
    ahora: new Date(),
  });
  return (
    <div
      role="status"
      aria-label="Sin conexión"
      className="mx-auto mb-5 flex max-w-7xl items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900"
    >
      <WifiOff size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="space-y-0.5">
        <p className="text-sm font-semibold">{titulo}</p>
        <p className="text-[13px] text-amber-800">{detalle}</p>
      </div>
    </div>
  );
}
