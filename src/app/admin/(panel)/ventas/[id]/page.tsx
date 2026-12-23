import type { Metadata } from 'next';
import { Ban, Pencil, Receipt } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Anular } from '@/components/bento/Anular';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso, Volver } from '@/components/bento/Pildoras';
import { puedeEntrar } from '@/lib/acceso/estados';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { fechaYHora } from '@/lib/auditoria/textos';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { ediciones, turnoConCierre, ventaPorId } from '@/lib/ventas/consultas';
import { puedeAnular, puedeEditar } from '@/lib/ventas/edicion';
import { horaDeVenta, subtituloDeVenta } from '@/lib/ventas/pantalla';
import { anularVentaDesdeElPanel } from '../acciones';
import { DatosDeLaVenta, LoQueLlevo, TotalDeLaVenta } from './PartesDeLaVenta';

export const metadata: Metadata = { title: 'Venta' };

const Acciones = ({ id, editar, anular }: { id: string; editar: boolean; anular: boolean }) => (
  <>
    {editar ? (
      <BotonEnlace href={`/admin/ventas/${id}/editar`} icono={Pencil}>
        Editar
      </BotonEnlace>
    ) : null}
    {anular ? (
      <Anular
        id={id}
        anular={anularVentaDesdeElPanel}
        titulo="Anular la venta"
        sinConexion="anularVenta"
      />
    ) : null}
  </>
);

export default async function FichaDeVenta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const {
    cliente,
    estado,
    datos: [venta, historial],
  } = await exigirPaginaYLeer('caja', (c) => Promise.all([ventaPorId(c, id), ediciones(c, id)]));
  if (!venta) notFound();
  const ahora = new Date();
  // Solo a la caja la frena el cierre del turno: a los demás no hace falta leerlo.
  const cerrado = estado === 'caja' && (await turnoConCierre(cliente, venta.fecha, venta.turno));
  const hora = horaDeVenta(venta.fecha, venta.cerrada_en);
  return (
    <Escena
      titulo={`Venta del ${fechaParaMostrar(venta.fecha)}`}
      subtitulo={subtituloDeVenta({ hora, canal: venta.canal })}
      icono={Receipt}
      arriba={<Volver href="/admin/ventas">Ventas</Volver>}
      acciones={
        <Acciones
          id={venta.id}
          editar={puedeEditar(venta, estado, ahora)}
          anular={puedeAnular(venta, estado, diaEnArgentina(ahora), cerrado)}
        />
      }
      ayuda="ventas"
    >
      {venta.anulado ? (
        <Aviso tono="mal" icono={Ban}>
          <strong>Anulada:</strong> {venta.motivo_anulacion}. No cuenta en los totales ni en la
          caja.
        </Aviso>
      ) : null}
      {venta.origen === 'fudo' && puedeEntrar(estado, 'encargado') ? (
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
              venta.cargada_por ? (
                <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-400">
                  Cargado por {venta.cargada_por} el {fechaYHora(venta.fecha_creacion)}
                </p>
              ) : null
            }
          />
        </div>
      </Grilla>
    </Escena>
  );
}
