import { Undo2 } from 'lucide-react';
import { Bloque } from '@/components/bento/Grilla';
import { Dato, Datos } from '@/components/bento/Pildoras';
import { textoDelTipo, type AnotadoYSacado } from '@/lib/caja/movimientos';
import { formatearPesos } from '@/lib/plata';

/** Lo que se anotó en el turno y no quedó en el cierre: solo lo ve el admin (pedido 105). */
export function SacadoDelCierre({ filas }: { filas: AnotadoYSacado[] }) {
  if (filas.length === 0) return null;
  return (
    <Bloque
      ancho="tercio"
      titulo="Se anotó y se sacó"
      nota="Lo que se anotó en el turno y no quedó en el cierre."
      icono={Undo2}
      tono="apagado"
    >
      <Datos>
        {filas.map((fila, i) => (
          <Dato
            key={`${fila.tipo}-${i}`}
            titulo={`${textoDelTipo(fila.tipo)} · lo anotó ${fila.persona}`}
          >
            <span className="tabular-nums">
              {fila.texto} · {formatearPesos(fila.montoCentavos)}
            </span>
          </Dato>
        ))}
      </Datos>
    </Bloque>
  );
}
