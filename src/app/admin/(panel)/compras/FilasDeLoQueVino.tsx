import { PackageCheck, PackagePlus } from 'lucide-react';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import type { RenglonDeLaCompra } from '@/lib/compras/consultas';
import { contenidoParaEditar } from '@/lib/materia-prima/esquemas';
import { formatearPesos } from '@/lib/plata';

type Props = { renglones: RenglonDeLaCompra[]; otrosCentavos: number };

/** Los artículos y los otros cargos de una compra, una fila cada uno: en su ficha y en su gasto. */
export function FilasDeLoQueVino({ renglones, otrosCentavos }: Props) {
  return (
    <>
      {renglones.map((r) => (
        <Fila
          key={r.formaId}
          ficha={<Ficha icono={PackageCheck} tono="bien" />}
          titulo={r.insumo}
          detalle={`${contenidoParaEditar(r.cantidad)} × ${r.comoSeCompra} a ${formatearPesos(r.precioCentavos)}`}
          derecha={<Monto valor={formatearPesos(r.subtotalCentavos)} />}
        />
      ))}
      {otrosCentavos > 0 ? (
        <Fila
          ficha={<Ficha icono={PackagePlus} tono="apagado" />}
          titulo="Otros cargos"
          detalle="Flete, percepciones o redondeos: no cambian el precio de los insumos."
          derecha={<Monto valor={formatearPesos(otrosCentavos)} />}
        />
      ) : null}
    </>
  );
}
