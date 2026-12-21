'use client';

import { motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import type { EnlaceDelPanel } from '@/lib/acceso/estados';
import { enlaceActivo, partirEnlaces } from '@/lib/acceso/navegacion';
import { EnlaceLateral } from './EnlaceLateral';
import { Marca } from './Marca';
import { PieDeSesion } from './PieDeSesion';

type Props = { nombre: string; enlaces: EnlaceDelPanel[] };

type PropsDeEnlace = { enlace: EnlaceDelPanel; activo: string | null };

const Enlace = ({ enlace, activo }: PropsDeEnlace) => (
  <EnlaceLateral enlace={enlace} activo={enlace.clave === activo} deslizable compacto />
);

/**
 * La barra lateral de Plan Reminder Pro, desde lg, con las secciones en grupos (extension) y
 * Mi cuenta fija abajo, fuera de ellos. El invitado no tiene secciones: no hay nav.
 */
export function BarraLateral({ nombre, enlaces }: Props) {
  const activo = enlaceActivo(enlaces, usePathname());
  const { grupos, cuenta } = partirEnlaces(enlaces);
  return (
    <aside className="fixed left-0 top-0 h-full w-[234px] border-r border-border bg-card hidden lg:flex flex-col z-50 [&>*]:[zoom:0.99]">
      <div className="px-6 pt-6 pb-4">
        <Marca tamano="lateral" />
      </div>
      {/* Las secciones, un 5% más chicas que el resto de la barra (Santiago, 2026-12-03, pedido 215). */}
      {enlaces.length > 0 ? (
        <motion.nav
          aria-label="Panel"
          className="flex-1 min-h-0 flex flex-col px-3.5 pb-2 [&>*]:[zoom:0.95]"
        >
          {/* Se desplaza si no entra (Santiago, 2026-11-20); en una pantalla baja, además, se juntan los grupos. */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden space-y-6 [@media(max-height:760px)]:space-y-3 pt-1">
            {grupos.map((grupo) => (
              <div key={grupo.titulo ?? 'secciones'} className="space-y-1">
                {grupo.titulo ? (
                  <p className="px-3.5 pb-0.5 text-[9px] font-black uppercase tracking-widest text-muted-foreground/70">
                    {grupo.titulo}
                  </p>
                ) : null}
                {grupo.enlaces.map((enlace) => (
                  <Enlace key={enlace.clave} enlace={enlace} activo={activo} />
                ))}
              </div>
            ))}
          </div>
          {cuenta ? (
            <div className="pt-1.5 mt-1.5 border-t border-border">
              <Enlace enlace={cuenta} activo={activo} />
            </div>
          ) : null}
        </motion.nav>
      ) : (
        <div className="flex-1" />
      )}
      <PieDeSesion nombre={nombre} />
    </aside>
  );
}
