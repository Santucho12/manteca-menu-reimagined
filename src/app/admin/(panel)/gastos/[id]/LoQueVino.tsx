import { PackageCheck, PackagePlus } from 'lucide-react';
import { Anular } from '@/components/bento/Anular';
import { BotonEnlace } from '@/components/bento/Botones';
import { Ficha, Fila, Filas, Monto } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import type { DetalleDelGasto } from '@/lib/compras/detalle';
import { contenidoParaEditar } from '@/lib/materia-prima/esquemas';
import { formatearPesos } from '@/lib/plata';
import { sacarLoQueVinoDesdeElPanel } from '../mercaderia/acciones';

type Props = {
  gastoId: string;
  detalle: DetalleDelGasto | null;
  /** Si el gasto puede sumar lo que vino: de Mercadería, sin detalle y sin anular. */
  detallable: boolean;
};

/** Lo que vino en un gasto de Mercadería (pedido 118): se ve, se agrega o se saca. */
export function LoQueVino({ gastoId, detalle, detallable }: Props) {
  if (!detalle) {
    if (!detallable) return null;
    return (
      <Bloque
        titulo="Lo que vino"
        nota="Sumale los artículos y cada insumo toma su precio. El monto no cambia."
        icono={PackagePlus}
        tono="naranja"
        accion={
          <BotonEnlace href={`/admin/gastos/${gastoId}/que-vino`} icono={PackagePlus}>
            Agregar qué vino
          </BotonEnlace>
        }
      />
    );
  }
  return <ConDetalle detalle={detalle} />;
}

function ConDetalle({ detalle }: { detalle: DetalleDelGasto }) {
  const otros = detalle.otrosCargosCentavos;
  return (
    <Bloque
      lleno
      titulo="Lo que vino"
      nota={`${detalle.factura ? `Factura ${detalle.factura} · ` : ''}Total ${formatearPesos(detalle.totalCentavos)}`}
      icono={PackageCheck}
      tono="bien"
      accion={
        <Anular
          id={detalle.compraId}
          anular={sacarLoQueVinoDesdeElPanel}
          titulo="Sacar lo que vino"
          texto="Sacar lo que vino"
          confirmar="Confirmar"
          aviso="Sacamos lo que vino: el gasto queda"
        />
      }
    >
      <Filas etiqueta="Lo que vino">
        {detalle.renglones.map((r) => (
          <Fila
            key={r.formaId}
            ficha={<Ficha icono={PackageCheck} tono="bien" />}
            titulo={r.insumo}
            detalle={`${contenidoParaEditar(r.cantidad)} × ${r.comoSeCompra} a ${formatearPesos(r.precioCentavos)}`}
            derecha={<Monto valor={formatearPesos(r.subtotalCentavos)} />}
          />
        ))}
        {otros > 0 ? (
          <Fila
            ficha={<Ficha icono={PackagePlus} tono="apagado" />}
            titulo="Otros cargos"
            detalle="Flete, percepciones o redondeos: no cambian el precio de los insumos."
            derecha={<Monto valor={formatearPesos(otros)} />}
          />
        ) : null}
      </Filas>
    </Bloque>
  );
}
