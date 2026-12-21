import type { Metadata } from 'next';
import { Pencil } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { catalogoParaVender, tiposParaVender } from '@/lib/vender/consultas';
import { renglonesParaEditar, ventaPorId } from '@/lib/ventas/consultas';
import { descuentoDeLaVenta, eleccionDeLosPagos } from '@/lib/ventas/edicion';
import { ticketDeLaVenta, tiposParaEditar } from '@/lib/ventas/ticketGuardado';
import { EditorDeVenta } from './EditorDeVenta';

export const metadata: Metadata = { title: 'Editar venta' };

// Entra quien trabaja en el local; hasta cuándo puede guardar la caja lo decide la base.
export default async function EditarVenta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('caja', (cliente) =>
    Promise.all([
      ventaPorId(cliente, id),
      renglonesParaEditar(cliente, id),
      catalogoParaVender(cliente),
      tiposParaVender(cliente),
    ]),
  );
  const [venta, renglones, catalogo, tipos] = datos;
  if (!venta || venta.anulado || venta.origen === 'fudo') notFound();
  const suTipo = venta.canal_id ? { id: venta.canal_id, nombre: venta.canal ?? '' } : null;
  const inicial = {
    ticket: ticketDeLaVenta(renglones),
    tipo: venta.canal_id,
    eleccion: eleccionDeLosPagos(venta.pagos),
    descuento: descuentoDeLaVenta(venta),
    motivoPrecio: venta.motivo_precio ?? '',
  };
  return (
    <Escena
      titulo="Editar la venta"
      subtitulo={`Del ${fechaParaMostrar(venta.fecha)}. Lo que ya está conserva el precio con que se cobró; lo que sumes va al de hoy.`}
      icono={Pencil}
      arriba={<Volver href={`/admin/ventas/${venta.id}`}>La venta</Volver>}
      ayuda="ventas"
    >
      <EditorDeVenta
        id={venta.id}
        catalogo={catalogo}
        tipos={tiposParaEditar(tipos, suTipo)}
        inicial={inicial}
      />
    </Escena>
  );
}
