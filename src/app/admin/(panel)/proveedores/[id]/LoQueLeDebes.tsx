import { Hourglass } from 'lucide-react';
import { Ficha, Fila, Filas, Monto } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { formatearPesos } from '@/lib/plata';
import type { Deuda } from '@/lib/proveedores/ficha';

/** Lo anotado a este proveedor sin pagar (pedido 124); sin nada, no aparece. */
export function LoQueLeDebes({ deudas }: { deudas: Deuda[] }) {
  if (deudas.length === 0) return null;
  return (
    <Bloque
      lleno
      titulo="Lo que le debés"
      nota="Tocá uno para anotar el pago en Gastos. Lo de más de 30 días aparece allá cuando se acerque."
      icono={Hourglass}
      tono="naranja"
    >
      <Filas etiqueta="Lo que le debés">
        {deudas.map((d) => (
          <Fila
            key={d.clave}
            {...(d.enlace ? { href: d.enlace } : {})}
            ficha={<Ficha icono={Hourglass} tono={d.vencida ? 'mal' : 'naranja'} />}
            titulo={d.nombre}
            chips={<Chip tono={d.vencida ? 'mal' : 'apagado'}>{d.vence}</Chip>}
            derecha={<Monto valor={formatearPesos(d.montoCentavos)} />}
          />
        ))}
      </Filas>
    </Bloque>
  );
}
