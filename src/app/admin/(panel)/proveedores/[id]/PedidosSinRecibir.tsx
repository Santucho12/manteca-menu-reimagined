import { ClipboardList, MessageCircle, PackageCheck } from 'lucide-react';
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

const WHATSAPP =
  'inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-emerald-700 ring-1 ring-emerald-200 transition-all hover:bg-emerald-50';

type PropsDelPedido = { pedido: PedidoSinRecibir; telefono: string | null };

/** Un pedido: lo que se pidió, mandarlo por WhatsApp, recibirlo o anularlo. */
function Pedido({ pedido, telefono }: PropsDelPedido) {
  const renglones = pedido.renglones.map((r) => ({
    insumo: r.insumo,
    comoSeCompra: r.comoSeCompra,
    cantidad: r.cantidadPedida ?? r.cantidad,
  }));
  const whatsapp = enlaceDelPedido(telefono, textoDelPedido(renglones));
  const dia = fechaParaMostrar(diaEnArgentina(new Date(pedido.armado)));
  return (
    <Fila
      ficha={<Ficha arriba={dia.slice(0, 5)} tono="naranja" />}
      titulo={`Pedido del ${dia}`}
      detalle={renglones.map((r) => `${contenidoParaEditar(r.cantidad)} × ${r.insumo}`).join(' · ')}
      acciones={
        <div className="flex flex-wrap items-center gap-2">
          {whatsapp ? (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={WHATSAPP}>
              <MessageCircle size={15} aria-hidden="true" /> Mandar por WhatsApp
            </a>
          ) : null}
          <BotonEnlace
            href={`/admin/gastos/mercaderia?pedido=${pedido.id}`}
            estilo="principal"
            tamano="chico"
            icono={PackageCheck}
          >
            Recibir
          </BotonEnlace>
          <Anular
            id={pedido.id}
            anular={anularCompraDesdeElPanel}
            titulo="Anular el pedido"
            texto="Anular pedido"
            aviso="Pedido anulado"
          />
        </div>
      }
    />
  );
}

/** Los pedidos sin recibir del proveedor (pedido 118); sin ninguno, nada. */
export function PedidosSinRecibir({
  pedidos,
  telefono,
}: {
  pedidos: PedidoSinRecibir[];
  telefono: string | null;
}) {
  if (pedidos.length === 0) return null;
  return (
    <Bloque
      lleno
      titulo="Pedidos sin recibir"
      nota="Cuando llegue la mercadería, tocá Recibir y cargá lo que vino."
      icono={ClipboardList}
      tono="naranja"
    >
      <Filas etiqueta="Pedidos sin recibir">
        {pedidos.map((pedido) => (
          <Pedido key={pedido.id} pedido={pedido} telefono={telefono} />
        ))}
      </Filas>
    </Bloque>
  );
}
