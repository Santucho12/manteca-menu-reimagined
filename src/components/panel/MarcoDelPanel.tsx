import type { ReactNode } from 'react';
import { Toaster } from '@/components/ui/sonner';
import type { EnlaceDelPanel } from '@/lib/acceso/estados';
import type { AvisoDelMarco } from '@/lib/acceso/marco';
import { AvisoDeProximamente } from './AvisoDeProximamente';
import { AvisoSinConexion } from './AvisoSinConexion';
import { BarraLateral } from './BarraLateral';
import { BarrasDelCelular } from './BarrasDelCelular';
import { NumerosDelMenu } from './NumerosDelMenu';
import { PendientesDelEquipo } from './PendientesDelEquipo';
import { Principal } from './Principal';

type Props = {
  nombre: string;
  /** Quién entró: lo cargado sin internet en este equipo queda a su nombre. */
  quien: { id: string; nombre: string };
  enlaces: EnlaceDelPanel[];
  /** De donde salen los números del menú; null para quien no los ve. */
  avisos: Promise<AvisoDelMarco[]> | null;
  children: ReactNode;
  /** Cuándo se armó la página: sin internet, el aviso dice de cuándo es lo que se ve. */
  generadoEn: string;
};

/**
 * La raiz de Plan Reminder Pro. Sin sus manchas de color: alla quedan detras del fondo y no se
 * ven. La barra lateral y las del celular se dibujan siempre y las alterna el CSS.
 */
export function MarcoDelPanel({ nombre, quien, enlaces, avisos, generadoEn, children }: Props) {
  return (
    // Inicio pide fondo blanco con data-fondo; las demás pantallas siguen sobre el gris.
    <div className="min-h-screen bg-background has-[[data-fondo=blanco]]:bg-white">
      <NumerosDelMenu avisos={avisos}>
        <BarraLateral nombre={nombre} enlaces={enlaces} />
        <BarrasDelCelular nombre={nombre} enlaces={enlaces} />
      </NumerosDelMenu>
      <Principal className="lg:ml-[234px] px-5 sm:px-4 md:px-8 pt-20 pb-28 lg:px-10 lg:pt-8 lg:pb-10 min-h-screen relative overflow-clip">
        <Toaster />
        <AvisoDeProximamente />
        <AvisoSinConexion generadoEn={generadoEn} />
        <PendientesDelEquipo quien={quien} />
        <div className="max-w-7xl mx-auto">{children}</div>
      </Principal>
    </div>
  );
}
