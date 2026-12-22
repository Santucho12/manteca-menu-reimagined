import type { ReactNode } from 'react';
import { TrabaDelCierre } from '@/components/caja/TrabaDelCierre';
import { MarcoDelPanel } from '@/components/panel/MarcoDelPanel';
import { puedeEntrar } from '@/lib/acceso/estados';
import { datosDelMarco, exigirPagina, type Acceso } from '@/lib/acceso/servidor';
import { estadoDelMostrador } from '@/lib/vender/consultas';

// Solo quien vende lee el estado del mostrador: al invitado no le sale la ventana del cierre.
async function estadoParaLaTraba({ cliente, estado }: Acceso) {
  if (!puedeEntrar(estado, 'caja')) return null;
  return estadoDelMostrador(cliente).catch(() => null);
}

export default async function LayoutDelMarco({ children }: { children: ReactNode }) {
  const acceso = await exigirPagina('panel');
  const marco = datosDelMarco(acceso);
  const traba = await estadoParaLaTraba(acceso);
  return (
    <MarcoDelPanel {...marco} generadoEn={new Date().toISOString()}>
      {traba ? <TrabaDelCierre inicial={traba} acceso={acceso.estado} /> : null}
      {children}
    </MarcoDelPanel>
  );
}
