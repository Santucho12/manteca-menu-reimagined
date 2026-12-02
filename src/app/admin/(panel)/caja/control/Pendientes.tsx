import { AlertTriangle, ArrowRight, Moon, Sun } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Ficha, Fila, Filas } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { diaDeLaSemana } from '@/lib/caja/diaDeLaSemana';
import { nombreDelTurno, type Turno } from '@/lib/caja/turnos';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';

type Pendiente = { fecha: string; turno: Turno };

/** Los turnos que vendieron y no tienen cierre: en rojo, cada uno con cargar su cierre (un día con ventas no se marca como que no abrió). */
export function Pendientes({ turnos }: { turnos: Pendiente[] }) {
  if (turnos.length === 0) return null;
  const cuantos = `${turnos.length} ${turnos.length === 1 ? 'turno pendiente' : 'turnos pendientes'}`;
  return (
    <Bloque
      lleno
      titulo={cuantos}
      nota="Vendieron y todavía no tienen cierre."
      icono={AlertTriangle}
      tono="mal"
      accion={<Chip tono="mal">Para cargar</Chip>}
      className="ring-rose-200"
    >
      <Filas etiqueta="Turnos sin cierre">
        {turnos.map(({ fecha, turno }) => (
          <Fila
            key={`${fecha}-${turno}`}
            ficha={
              <Ficha icono={turno === 1 ? Sun : Moon} tono={turno === 1 ? 'amarillo' : 'violeta'} />
            }
            titulo={`${diaDeLaSemana(fecha)} ${fechaParaMostrar(fecha)}`}
            detalle={nombreDelTurno(turno)}
            acciones={
              <BotonEnlace
                href={`/admin/caja?fecha=${fecha}&turno=${turno}`}
                estilo="peligro"
                tamano="chico"
                icono={ArrowRight}
              >
                Cargar cierre
              </BotonEnlace>
            }
          />
        ))}
      </Filas>
    </Bloque>
  );
}
