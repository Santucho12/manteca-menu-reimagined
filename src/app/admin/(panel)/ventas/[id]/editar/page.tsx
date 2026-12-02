import type { Metadata } from 'next';
import { PackageX, Pencil } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Aviso, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { catalogoParaVender, tiposParaVender } from '@/lib/vender/consultas';
import { ventaPorId } from '@/lib/ventas/consultas';
import { descuentoDeLaVenta, eleccionDeLosPagos, ticketDeLaVenta } from '@/lib/ventas/edicion';
import { EditorDeVenta } from './EditorDeVenta';

export const metadata: Metadata = { title: 'Editar venta' };

// El admin y Caja: a Caja la base le muestra solo las ventas de los últimos 30 minutos (pedido 102).
export default async function EditarVenta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('caja', (cliente) =>
    Promise.all([ventaPorId(cliente, id), catalogoParaVender(cliente), tiposParaVender(cliente)]),
  );
  const [venta, catalogo, tipos] = datos;
  if (!venta || venta.anulado || venta.origen === 'fudo') notFound();
  const { ticket, faltan } = ticketDeLaVenta(venta.renglones, catalogo);
  const inicial = {
    ticket,
    tipo: venta.canal_id,
    eleccion: eleccionDeLosPagos(venta.pagos),
    descuento: descuentoDeLaVenta(venta),
  };
  return (
    <Escena
      titulo="Editar la venta"
      subtitulo={`Del ${fechaParaMostrar(venta.fecha)}. Cambiá lo que haga falta y guardá con el motivo.`}
      icono={Pencil}
      arriba={<Volver href={`/admin/ventas/${venta.id}`}>La venta</Volver>}
      ayuda="ventas"
    >
      {faltan > 0 ? (
        <Aviso tono="mal" icono={PackageX}>
          {faltan === 1 ? 'Un producto ya no está' : `${faltan} productos ya no están`} en el menú y
          no se cargaron: si guardás, salen de la venta.
        </Aviso>
      ) : null}
      <EditorDeVenta id={venta.id} catalogo={catalogo} tipos={tipos} inicial={inicial} />
    </Escena>
  );
}
