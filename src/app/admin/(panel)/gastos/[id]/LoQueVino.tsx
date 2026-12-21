import { PackageCheck, Pencil, ShoppingCart, Wallet } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Ficha, Fila, Filas, Monto } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import type { Compra } from '@/lib/compras/consultas';
import { enlaceDeLaCompra, enlaceParaEditarDesdeElGasto } from '@/lib/compras/destino';
import type { DetalleDelGasto } from '@/lib/compras/detalle';
import { lineasDelPago, notaDeLoPorPagar } from '@/lib/compras/diferencia';
import { formatearPesos } from '@/lib/plata';
import { FilasDeLoQueVino } from '../../compras/FilasDeLoQueVino';

type Props = {
  detalle: DetalleDelGasto | null;
  /** Lo que salió en este gasto: se compara con lo que vino (pedido 190). */
  pagadoCentavos: number;
  /** Anulado el pago, la compra ya no es la de este gasto: solo se ve. */
  anulado: boolean;
};

/** Lo que vino se corrige desde acá y se vuelve al gasto (Santiago, 2026-12-19, pedido 232). */
const EditarLaCompra = ({ compraId }: { compraId: string }) => (
  <BotonEnlace href={enlaceParaEditarDesdeElGasto(compraId)} icono={Pencil}>
    Editar la compra
  </BotonEnlace>
);

const VerLaCompra = ({ compraId }: { compraId: string }) => (
  <BotonEnlace href={enlaceDeLaCompra(compraId)} icono={ShoppingCart}>
    Ver la compra
  </BotonEnlace>
);

/** Lo que vino en un gasto de una compra (pedido 118), con lo pagado y la diferencia. */
export function LoQueVino({ detalle, pagadoCentavos, anulado }: Props) {
  if (!detalle) return null;
  const Accion = anulado ? VerLaCompra : EditarLaCompra;
  // Ya pagada, lo pagado no cambia solo: abajo se ve cuánto fue y qué pasó con la diferencia.
  const pago = lineasDelPago({ ...detalle, valorCentavos: detalle.totalCentavos, pagadoCentavos });
  return (
    <Bloque
      lleno
      titulo="Lo que vino"
      nota={`${detalle.factura ? `Factura ${detalle.factura} · ` : ''}Total ${formatearPesos(detalle.totalCentavos)}`}
      icono={PackageCheck}
      tono="bien"
      accion={<Accion compraId={detalle.compraId} />}
    >
      <Filas etiqueta="Lo que vino">
        <FilasDeLoQueVino
          renglones={detalle.renglones}
          otrosCentavos={detalle.otrosCargosCentavos}
        />
        {pago.map((linea, indice) => (
          <Fila
            key={`${linea.titulo}-${indice}`}
            ficha={<Ficha icono={Wallet} tono={linea.tono} />}
            titulo={linea.titulo}
            detalle={linea.detalle}
            derecha={<Monto valor={formatearPesos(linea.montoCentavos)} />}
          />
        ))}
      </Filas>
    </Bloque>
  );
}

type PropsPorPagar = { compra: Compra; debeCentavos: number };

/** Lo que vino en algo por pagar de una compra (pedido 190): se ve antes de pagarlo. */
export function LoQueVinoPorPagar({ compra, debeCentavos }: PropsPorPagar) {
  return (
    <Bloque
      lleno
      titulo="Lo que vino"
      nota={notaDeLoPorPagar(
        compra.total_centavos,
        debeCentavos,
        compra.diferencia === 'nota_de_credito',
      )}
      icono={PackageCheck}
      tono="bien"
      accion={<EditarLaCompra compraId={compra.id} />}
    >
      <Filas etiqueta="Lo que vino">
        <FilasDeLoQueVino
          renglones={compra.renglonesDeLaCompra}
          otrosCentavos={compra.otrosCargosCentavos}
        />
      </Filas>
    </Bloque>
  );
}
