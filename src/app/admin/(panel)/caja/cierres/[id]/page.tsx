import type { Metadata } from 'next';
import { Calculator, MessageCircleWarning, Pencil, Scale, Wallet } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Anular } from '@/components/bento/Anular';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { cierreConFondoAnterior, type Cierre } from '@/lib/caja/consultas';
import { anotadoYSacadoDelTurno, postergacionesDelCierre } from '@/lib/caja/consultasDeTurnos';
import { textoDePostergaciones } from '@/lib/caja/turnos';
import { totalesDelCierre } from '@/lib/caja/vistaDelCierre';
import { formatearPesos } from '@/lib/plata';
import type { Cliente } from '@/lib/supabase/cliente';
import { anularCierreDesdeElPanel } from '../../acciones';
import { canalesDeVenta, ventasDelTurno } from '@/lib/ventas/consultas';
import { DatosDelCierre, MedioPorMedio, Resultado, TiposDelCierre } from './FichaDelCierre';
import { SacadoDelCierre } from './SacadoDelCierre';
import { VentasDelTurno } from './VentasDelTurno';

export const metadata: Metadata = { title: 'Cierre de caja' };

// El cierre y, con su fecha y su turno, cuántas veces se postergó.
async function leerElCierre(cliente: Cliente, id: string) {
  const datos = await cierreConFondoAnterior(cliente, id);
  if (!datos) return null;
  const postergaciones = await postergacionesDelCierre(
    cliente,
    datos.cierre.fecha,
    datos.cierre.turno,
  );
  return { ...datos, postergaciones: textoDePostergaciones(postergaciones) };
}

// Las ventas del turno del cierre y los tipos de venta prendidos, para pintar cada tipo.
async function ventasConSusTipos(cliente: Cliente, cierre: Cierre) {
  const [filas, tipos] = await Promise.all([
    ventasDelTurno(cliente, cierre.fecha, cierre.turno),
    canalesDeVenta(cliente),
  ]);
  return { filas, tipos: tipos.filter((t) => t.activo).map((t) => t.nombre) };
}

// Lo que solo ve el admin: las ventas del turno (Caja cuenta a ciegas) y lo que se anotó y se sacó.
async function paraElAdmin(cliente: Cliente, cierre: Cierre) {
  const [ventas, sacado] = await Promise.all([
    ventasConSusTipos(cliente, cierre),
    anotadoYSacadoDelTurno(cliente, cierre.fecha, cierre.turno),
  ]);
  return { ventas, sacado };
}

// Solo el admin corrige o anula un cierre guardado.
function Acciones({ cierre, admin }: { cierre: Cierre; admin: boolean }) {
  if (!admin || cierre.anulado) return null;
  return (
    <>
      <BotonEnlace href={`/admin/caja/cierres/${cierre.id}/editar`} icono={Pencil}>
        Editar
      </BotonEnlace>
      <Anular id={cierre.id} anular={anularCierreDesdeElPanel} titulo="Anular el cierre" />
    </>
  );
}

export default async function DetalleDelCierre({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // RLS decide: Caja lee solo los suyos; uno ajeno no existe para ella.
  const { cliente, estado, datos } = await exigirPaginaYLeer('caja', (c) => leerElCierre(c, id));
  if (!datos) notFound();
  const admin = estado === 'admin';
  const { cierre } = datos;
  const totales = totalesDelCierre(cierre.medios);
  const delAdmin = admin ? await paraElAdmin(cliente, cierre) : null;
  return (
    <Escena
      titulo="Cierre de caja"
      subtitulo="El resultado del turno, medio por medio."
      icono={Calculator}
      arriba={
        <Volver href={admin ? '/admin/caja/control' : '/admin/caja/mis-cierres'}>
          {admin ? 'Control de cierres' : 'Mis cierres'}
        </Volver>
      }
      acciones={<Acciones cierre={cierre} admin={admin} />}
      ayuda={admin ? 'control' : 'caja'}
    >
      {admin ? null : (
        <Aviso icono={MessageCircleWarning}>
          ¿Algo está mal? Avisale a un administrador: lo corrige desde el control de cierres.
        </Aviso>
      )}
      <Grilla>
        <Resultado cierre={cierre} />
        <Cifra
          ancho="cuarto"
          etiqueta="Contado"
          valor={formatearPesos(totales.contadoCentavos)}
          nota="Lo que se contó"
          icono={Wallet}
          tono="violeta"
        />
        <Cifra
          ancho="cuarto"
          etiqueta="Esperado"
          valor={formatearPesos(totales.esperadoCentavos)}
          nota="Según las ventas"
          icono={Scale}
        />
        <MedioPorMedio cierre={cierre} />
        <DatosDelCierre
          cierre={cierre}
          fondoAnteriorCentavos={datos.fondoAnteriorCentavos}
          postergaciones={datos.postergaciones}
        />
        <TiposDelCierre cierre={cierre} />
        {delAdmin ? <SacadoDelCierre filas={delAdmin.sacado} /> : null}
        {delAdmin ? (
          <VentasDelTurno filas={delAdmin.ventas.filas} tipos={delAdmin.ventas.tipos} />
        ) : null}
      </Grilla>
    </Escena>
  );
}
