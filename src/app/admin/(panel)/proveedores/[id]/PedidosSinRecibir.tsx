import { ClipboardList, MessageCircle, PackageCheck, Pencil } from 'lucide-react';
import { Anular } from '@/components/bento/Anular';
import { BotonEnlace } from '@/components/bento/Botones';
import { Ficha, Fila, Filas } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import type { PedidoSinRecibir } from '@/lib/compras/detalle';
import { enlaceDelPedido, textoDelPedido } from '@/lib/compras/pantalla';
import { diaEnArgentina } from '@/lib/fechas';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { contenidoParaEditar } from '@/lib/materia-prima/esquemas';
import { anularCompraDesdeElPanel } from '../../gastos/mercaderia/acciones';
import { CopiarPedido } from './CopiarPedido';

const WHATSAPP =
  'inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-emerald-700 ring-1 ring-emerald-200 transition-all hover:bg-emerald-50';

type PropsDeLosPedidos = {
  proveedorId: string;
  telefono: string | null;
  /** Desactivado, la base no deja recibirlo ni cambiarlo (pedido 124). */
  puedeRecibir: boolean;
};
type PropsDelPedido = PropsDeLosPedidos & { pedido: PedidoSinRecibir };

/** Recibir y Cambiar: solo con el proveedor activo. */
function RecibirOCambiar({ pedidoId, proveedorId }: { pedidoId: string; proveedorId: string }) {
  return (
    <>
      <BotonEnlace
        href={`/admin/gastos/mercaderia?pedido=${pedidoId}`}
        estilo="principal"
        tamano="chico"
        icono={PackageCheck}
      >
        Recibir
      </BotonEnlace>
      <BotonEnlace
        href={`/admin/proveedores/${proveedorId}/pedido?cambiar=${pedidoId}`}
        tamano="chico"
        icono={Pencil}
      >
        Cambiar
      </BotonEnlace>
    </>
  );
}

/** Un pedido: lo que se pidió, mandarlo o copiarlo, recibirlo, cambiarlo o anularlo. */
function Pedido({ pedido, proveedorId, telefono, puedeRecibir }: PropsDelPedido) {
  const renglones = pedido.renglones.map((r) => ({
    insumo: r.insumo,
    comoSeCompra: r.comoSeCompra,
    cantidad: r.cantidadPedida ?? r.cantidad,
  }));
  const texto = textoDelPedido(renglones);
  const whatsapp = enlaceDelPedido(telefono, texto);
  const dia = fechaParaMostrar(diaEnArgentina(new Date(pedido.armado)));
  return (
    <Fila
      ficha={<Ficha arriba={dia.slice(0, 5)} tono="naranja" />}
      titulo={`Pedido del ${dia}`}
      detalle={renglones.map((r) => `${contenidoParaEditar(r.cantidad)} × ${r.insumo}`).join(' · ')}
      accionesAbajo={
        <>
          {whatsapp ? (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={WHATSAPP}>
              <MessageCircle size={15} aria-hidden="true" /> Mandar por WhatsApp
            </a>
          ) : null}
          <CopiarPedido texto={texto} />
          {puedeRecibir ? <RecibirOCambiar pedidoId={pedido.id} proveedorId={proveedorId} /> : null}
          <Anular
            id={pedido.id}
            anular={anularCompraDesdeElPanel}
            titulo="Anular el pedido"
            texto="Anular pedido"
            aviso="Pedido anulado"
          />
        </>
      }
    />
  );
}

/** Los pedidos sin recibir del proveedor (pedido 118); sin ninguno, nada. */
export function PedidosSinRecibir({
  pedidos,
  ...delProveedor
}: PropsDeLosPedidos & { pedidos: PedidoSinRecibir[] }) {
  if (pedidos.length === 0) return null;
  return (
    <Bloque
      lleno
      titulo="Pedidos sin recibir"
      nota={
        delProveedor.puedeRecibir
          ? 'Cuando llegue la mercadería, tocá Recibir y cargá lo que vino.'
          : 'Está desactivado: reactivalo para recibirlos, o anulalos.'
      }
      icono={ClipboardList}
      tono="naranja"
    >
      <Filas etiqueta="Pedidos sin recibir">
        {pedidos.map((pedido) => (
          <Pedido key={pedido.id} pedido={pedido} {...delProveedor} />
        ))}
      </Filas>
    </Bloque>
  );
}
