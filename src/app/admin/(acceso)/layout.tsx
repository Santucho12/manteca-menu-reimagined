import type { ReactNode } from 'react';
import '@/estilos/ingreso-dorado.css';
import { EntradaDelIngreso } from '@/components/panel/Entradas';
import { Marca } from '@/components/panel/Marca';
import { Principal } from '@/components/panel/Principal';
import { FLOTA } from '@/components/bento/tonos';

/** Ingreso, registro y cambio obligado: la pantalla de ingreso de Plan Reminder Pro. */
export default function LayoutDeAcceso({ children }: { children: ReactNode }) {
  return (
    <div className="ingreso-dorado">
      <Principal className="min-h-screen bg-background relative overflow-clip flex items-center justify-center p-4">
        <EntradaDelIngreso className="w-full max-w-[26rem]">
          <div className="mb-6 flex flex-col items-center text-center animate-in-fade">
            <Marca tamano="ingreso" />
          </div>
          <div className={`rounded-[28px] bg-white px-7 py-8 md:px-8 ${FLOTA}`}>{children}</div>
        </EntradaDelIngreso>
      </Principal>
    </div>
  );
}
