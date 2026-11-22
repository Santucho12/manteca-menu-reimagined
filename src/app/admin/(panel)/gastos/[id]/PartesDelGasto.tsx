import { Ban, Info, Receipt } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Aviso, Dato, Datos } from '@/components/bento/Pildoras';
import type { Gasto, Opcion } from '@/lib/gastos/consultas';
import { fechaParaMostrar, nombreDeMedio } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';

const ENLACE = 'font-semibold underline underline-offset-4';
const VUELVE = 'Si lo anulás, vuelve a Próximos pagos.';

export type FijoDelGasto = { id: string; nombre: string } | null;

/** De dónde salió el gasto: una compra, un cierre de caja, un fijo o algo que estaba por pagar. */
export function Avisos({ gasto, fijo }: { gasto: Gasto; fijo: FijoDelGasto }) {
  const vuelve = gasto.por_pagar_id !== null;
  return (
    <>
      {gasto.compra_id ? (
        <Aviso icono={Info}>
          Este gasto es de una compra.{' '}
          <Link href={`/admin/compras/${gasto.compra_id}`} className={ENLACE}>
            Ver la compra
          </Link>
        </Aviso>
      ) : null}
      {gasto.cierre_id ? (
        <Aviso tono="naranja" icono={Info}>
          Salió de un cierre de caja. Podés cambiarle la categoría o sumarle el proveedor. El monto
          y la fecha se corrigen anulando{' '}
          <Link href={`/admin/caja/cierres/${gasto.cierre_id}`} className={ENLACE}>
            el cierre
          </Link>
          .
        </Aviso>
      ) : gasto.anotado_en_el_turno ? (
        <Aviso tono="naranja" icono={Info}>
          Se anotó en el turno abierto de la caja y todavía no tiene su cierre. Podés cambiarle la
          categoría o sumarle el proveedor. El monto se corrige o se anula desde Caja.
        </Aviso>
      ) : fijo ? (
        <Aviso tono="violeta" icono={Info}>
          Es un pago del gasto fijo «{fijo.nombre}». Si cambió para los próximos meses,{' '}
          <Link href={`/admin/gastos/fijos/${fijo.id}`} className={ENLACE}>
            editá el gasto fijo
          </Link>
          .{vuelve ? ` ${VUELVE}` : null}
        </Aviso>
      ) : vuelve ? (
        <Aviso icono={Info}>Es el pago de algo que estaba por pagar. {VUELVE}</Aviso>
      ) : null}
    </>
  );
}

type PropsDelAnulado = {
  gasto: Gasto;
  categorias: Opcion[];
  proveedores: Opcion[];
  pie: ReactNode;
};

const nombreDe = (lista: Opcion[], id: string | null) =>
  lista.find((item) => item.id === id)?.nombre ?? '—';

/** Un gasto anulado ya no se corrige: se ven sus datos y el motivo. */
export function GastoAnulado({ gasto, categorias, proveedores, pie }: PropsDelAnulado) {
  return (
    <>
      <Aviso tono="mal" icono={Ban}>
        <strong>Anulado:</strong> {gasto.motivo_anulacion ?? 'sin motivo'}. No cuenta en los
        totales.
      </Aviso>
      <Grilla>
        <Bloque ancho="dosTercios" titulo="El gasto" icono={Receipt} tono="apagado">
          <Datos>
            <Dato titulo="Fecha">{fechaParaMostrar(gasto.fecha)}</Dato>
            <Dato titulo="Monto">
              <span className="tabular-nums line-through">
                {formatearPesos(gasto.monto_centavos)}
              </span>
            </Dato>
            <Dato titulo="Categoría">{nombreDe(categorias, gasto.categoria_id)}</Dato>
            <Dato titulo="Proveedor">{nombreDe(proveedores, gasto.proveedor_id)}</Dato>
            <Dato titulo="Medio de pago">{nombreDeMedio(gasto.medio_de_pago)}</Dato>
            <Dato titulo="Descripción">{gasto.descripcion ?? '—'}</Dato>
          </Datos>
          {pie}
        </Bloque>
      </Grilla>
    </>
  );
}
