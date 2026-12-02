import type { Metadata } from 'next';
import { Ban, Pencil, Receipt } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Anular } from '@/components/bento/Anular';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso, Volver } from '@/components/bento/Pildoras';
import { CargadoPor } from '@/components/panel/CargadoPor';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { ediciones, ventaPorId, type Venta } from '@/lib/ventas/consultas';
import { puedeEditar } from '@/lib/ventas/edicion';
import { horaDeVenta, subtituloDeVenta } from '@/lib/ventas/pantalla';
import { anularVentaDesdeElPanel } from '../acciones';
import { DatosDeLaVenta, LoQueLlevo, TotalDeLaVenta } from './PartesDeLaVenta';

export const metadata: Metadata = { title: 'Venta' };

// Editarla (admin siempre, Caja en sus 30 minutos) y, el admin, anularla. Las de Fudo no se tocan.
function Acciones({ venta, estado }: { venta: Venta; estado: string }) {
  if (venta.anulado) return null;
  const editar = puedeEditar(venta, estado, new Date());
  const anular = estado === 'admin' && venta.origen !== 'fudo';
  return (
    <>
      {editar ? (
        <BotonEnlace href={`/admin/ventas/${venta.id}/editar`} icono={Pencil}>
          Editar
        </BotonEnlace>
      ) : null}
      {anular ? (
        <Anular id={venta.id} anular={anularVentaDesdeElPanel} titulo="Anular la venta" />
      ) : null}
    </>
  );
}

export default async function FichaDeVenta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A Caja la base le muestra solo las de los últimos 30 minutos (pedido 102).
  const {
    cliente,
    estado,
    datos: [venta, historial],
  } = await exigirPaginaYLeer('caja', (c) => Promise.all([ventaPorId(c, id), ediciones(c, id)]));
  if (!venta) notFound();
  const hora = horaDeVenta(venta.fecha, venta.cerrada_en);
  return (
    <Escena
      titulo={`Venta del ${fechaParaMostrar(venta.fecha)}`}
      subtitulo={subtituloDeVenta({ hora, canal: venta.canal })}
      icono={Receipt}
      arriba={<Volver href="/admin/ventas">Ventas</Volver>}
      acciones={<Acciones venta={venta} estado={estado} />}
      ayuda="ventas"
    >
      {venta.anulado ? (
        <Aviso tono="mal" icono={Ban}>
          <strong>Anulada:</strong> {venta.motivo_anulacion}. No cuenta en los totales ni en la
          caja.
        </Aviso>
      ) : null}
      {venta.origen === 'fudo' && estado === 'admin' ? (
        <Aviso>Vino de Fudo, antes de dejarlo: no se anula.</Aviso>
      ) : null}
      <Grilla>
        <LoQueLlevo venta={venta} />
        <div className="space-y-5 md:col-span-6 xl:col-span-4">
          <TotalDeLaVenta venta={venta} />
          <DatosDeLaVenta
            venta={venta}
            ediciones={historial}
            pie={
              <div className="mt-4 border-t border-slate-100 pt-4 text-[13px]">
                <CargadoPor cliente={cliente} tabla="ventas" id={venta.id} />
              </div>
            }
          />
        </div>
      </Grilla>
    </Escena>
  );
}
