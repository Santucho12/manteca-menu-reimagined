import { CircleCheck } from 'lucide-react';
import { Vacio } from '@/components/bento/Pildoras';
import { BotonDeAyuda } from '@/components/panel/Ayuda';
import { EncabezadoDePantalla } from '@/components/panel/EncabezadoDePantalla';
import { EntradaDePantalla } from '@/components/panel/Entradas';
import type { Aviso } from '@/lib/inicio/avisos';
import { AYUDAS } from '@/lib/panel/ayudas';
import { Avisos } from './Avisos';

/** El Inicio del encargado: lo que hay que atender, sin la plata del mes (pedido 231). */
export function InicioEncargado({ avisos }: { avisos: Aviso[] }) {
  return (
    <>
      <EncabezadoDePantalla
        titulo="Inicio"
        subtitulo="Lo que hay que atender para comenzar el día."
        ayuda={<BotonDeAyuda ayuda={AYUDAS['inicio-encargado']} />}
      />
      <EntradaDePantalla>
        <Avisos
          avisos={avisos}
          todos
          vacio={
            <Vacio titulo="Todo al día" texto="No hay nada para atender." icono={CircleCheck} />
          }
        />
      </EntradaDePantalla>
    </>
  );
}
