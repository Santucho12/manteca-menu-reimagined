import { Ban, ShoppingCart } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { compraConSuPago } from '@/lib/compras/loPagado';
import { diaEnArgentina } from '@/lib/fechas';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import {
  AnularLaCompra,
  ElPago,
  LoQuePediste,
  MandarElPedido,
  VolverAPedir,
} from './PartesDeLaCompra';

export const metadata: Metadata = { title: 'Compra' };

/** La ficha de una compra (pedido 199): lo pedido, el pago, mandar el pedido, editarla y anularla. */
export default async function FichaDeLaCompra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', (c) => compraConSuPago(c, id));
  if (!datos || datos.compra.estado !== 'recibida') notFound();
  const { compra, pago } = datos;
  const factura = compra.factura ? ` · Factura ${compra.factura}` : '';
  return (
    <Escena
      titulo={`Compra a ${compra.proveedor}`}
      subtitulo={`Del ${fechaParaMostrar(compra.fecha ?? '')}${factura}`}
      icono={ShoppingCart}
      arriba={<Volver href="/admin/compras">Compras</Volver>}
      ayuda="compras"
      acciones={
        <>
          <VolverAPedir compra={compra} />
          {compra.anulado ? null : <AnularLaCompra compra={compra} />}
        </>
      }
    >
      {compra.anulado ? <Aviso icono={Ban}>Anulada: {compra.motivoAnulacion}</Aviso> : null}
      <Grilla>
        <LoQuePediste compra={compra} />
        <ElPago compra={compra} pago={pago} hoy={diaEnArgentina(new Date())} />
        {compra.anulado ? null : <MandarElPedido compra={compra} />}
      </Grilla>
    </Escena>
  );
}
