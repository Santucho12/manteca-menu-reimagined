import { ShoppingCart } from 'lucide-react';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { FilasPlegables } from '@/components/bento/FilasPlegables';
import { Chip } from '@/components/bento/Pildoras';
import type { FilaDeCompra } from '@/lib/compras/consultas';
import { estadoDeCompra } from '@/lib/compras/pantalla';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';

const TONOS = { Anulada: 'apagado', Pedida: 'naranja', Recibida: 'bien' } as const;

type Props = { compras: FilaDeCompra[] };

/** Sus últimas compras. Lo que se le compra y a cuánto va aparte, en Qué le comprás. */
export function ComprasDelProveedor({ compras }: Props) {
  if (compras.length === 0) {
    return (
      <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 md:mx-7">
        Todavía no se le hizo ninguna compra.
      </p>
    );
  }
  return (
    <div>
      {compras.length > 0 ? (
        <FilasPlegables etiqueta="Compras del proveedor">
          {compras.map((c) => {
            const estado = estadoDeCompra(c);
            return (
              <Fila
                key={c.id}
                href={`/admin/compras/${c.id}`}
                apagada={c.anulado}
                ficha={<Ficha icono={ShoppingCart} tono={TONOS[estado]} />}
                titulo={c.fecha ? fechaParaMostrar(c.fecha) : 'Pedido sin recibir'}
                detalle={c.renglones === 1 ? '1 artículo' : `${c.renglones} artículos`}
                chips={<Chip tono={TONOS[estado]}>{estado}</Chip>}
                derecha={<Monto valor={formatearPesos(c.total_centavos)} tachado={c.anulado} />}
              />
            );
          })}
        </FilasPlegables>
      ) : null}
    </div>
  );
}
