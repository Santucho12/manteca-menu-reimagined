import { MessageCircle, Pencil, RotateCcw, ShoppingBag, Wallet } from 'lucide-react';
import { Anular } from '@/components/bento/Anular';
import { BotonEnlace } from '@/components/bento/Botones';
import { Filas } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import type { Compra } from '@/lib/compras/consultas';
import { estadoDeLaCompra, textoDeLoPagado, type CompraConSuPago } from '@/lib/compras/loPagado';
import { enlaceDelPedido, textoDelPedido } from '@/lib/compras/pantalla';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import { anularCompraDesdeElPanel } from '../acciones';
import { FilasDeLoQueVino } from '../FilasDeLoQueVino';
import { CopiarPedido } from './CopiarPedido';

type ConCompra = { compra: Compra };

/** Los artículos y los otros cargos; si llegó distinto, se edita (pedido 190). */
export function LoQuePediste({ compra }: ConCompra) {
  return (
    <Bloque
      lleno
      titulo="Lo que pediste"
      nota={`Total ${formatearPesos(compra.total_centavos)}`}
      icono={ShoppingBag}
      tono="naranja"
      accion={
        compra.anulado ? null : (
          <BotonEnlace href={`/admin/compras/${compra.id}/editar`} icono={Pencil}>
            Editar
          </BotonEnlace>
        )
      }
    >
      <Filas etiqueta="Lo que pediste">
        <FilasDeLoQueVino
          renglones={compra.renglonesDeLaCompra}
          otrosCentavos={compra.otrosCargosCentavos}
        />
      </Filas>
    </Bloque>
  );
}

function notaDelPago(compra: Compra): string {
  if (compra.anulado) return 'Anulada: no cuenta en Gastos.';
  if (compra.pagada) return 'Está en Pagados, en Gastos.';
  return `Vence el ${fechaParaMostrar(compra.vencimiento ?? '')}: está en Próximos pagos.`;
}

/** Pagada, cuánto se pagó (pedido 235) y adónde verlo; por pagar, el enlace para pagarla. */
export function ElPago({ compra, pago, hoy }: CompraConSuPago & { hoy: string }) {
  const { texto, tono } = estadoDeLaCompra(compra, pago, hoy);
  const pagoId = compra.gastoId ?? compra.pagoId;
  return (
    <Bloque
      titulo="El pago"
      nota={notaDelPago(compra)}
      icono={Wallet}
      tono="bien"
      accion={<Chip tono={tono}>{texto}</Chip>}
    >
      {pago ? <p className="mb-4 text-sm text-slate-600">{textoDeLoPagado(pago)}</p> : null}
      {compra.anulado ? null : pagoId ? (
        <BotonEnlace href={`/admin/gastos/${pagoId}`} icono={Wallet}>
          Ver el pago en Gastos
        </BotonEnlace>
      ) : (
        <BotonEnlace
          href={`/admin/gastos?pagar=${compra.porPagarId}`}
          estilo="principal"
          icono={Wallet}
        >
          Pagarla
        </BotonEnlace>
      )}
    </Bloque>
  );
}

const WHATSAPP =
  'inline-flex h-11 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(5,150,105,0.7)] transition-all hover:bg-emerald-500';

/** El pedido por WhatsApp, con lo pedido escrito; sin teléfono, para copiarlo y mandarlo. */
export function MandarElPedido({ compra }: ConCompra) {
  const texto = textoDelPedido(compra.renglonesDeLaCompra);
  const whatsapp = enlaceDelPedido(compra.telefono, texto);
  return (
    <Bloque
      titulo="Mandar el pedido"
      nota={
        whatsapp ? 'Por WhatsApp, con lo que le pediste.' : 'No tiene teléfono: copialo y mandalo.'
      }
      icono={MessageCircle}
      tono="bien"
    >
      <div className="flex flex-wrap items-center gap-2">
        {whatsapp ? (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={WHATSAPP}>
            <MessageCircle size={17} aria-hidden="true" /> WhatsApp
          </a>
        ) : null}
        <CopiarPedido texto={texto} />
      </div>
    </Bloque>
  );
}

/** Volver a pedir (pedido 203): una compra nueva con el mismo proveedor y lo mismo, al precio de hoy. */
export const VolverAPedir = ({ compra }: ConCompra) => (
  <BotonEnlace href={`/admin/compras/nueva?repetir=${compra.id}`} icono={RotateCcw}>
    Volver a pedir
  </BotonEnlace>
);

/** Anular la compra anula su gasto o su por pagar y, si ya se pagó, el pago. */
export function AnularLaCompra({ compra }: ConCompra) {
  return (
    <Anular
      id={compra.id}
      anular={anularCompraDesdeElPanel}
      titulo={`Anular la compra a ${compra.proveedor}`}
      texto="Anular"
      confirmar="Anular la compra"
      aviso="Compra anulada"
    />
  );
}
