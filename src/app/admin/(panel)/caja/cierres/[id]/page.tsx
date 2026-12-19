import type { Metadata } from 'next';
import { Calculator, MessageCircleWarning, Pencil, Scale, Wallet } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Anular } from '@/components/bento/Anular';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso, Volver } from '@/components/bento/Pildoras';
import { puedeEntrar } from '@/lib/acceso/estados';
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

// Las ventas del turno las ve quien trabaja en el local; lo que se anotó y se sacó es el control
// de quien supervisa: el encargado y el admin (pedido 231).
async function loDelTurno(cliente: Cliente, cierre: Cierre, supervisa: boolean) {
  const [ventas, sacado] = await Promise.all([
    ventasConSusTipos(cliente, cierre),
    supervisa ? anotadoYSacadoDelTurno(cliente, cierre.fecha, cierre.turno) : [],
  ]);
  return { ventas, sacado };
}

// Solo el encargado y el admin corrigen o anulan un cierre guardado.
function Acciones({ cierre, supervisa }: { cierre: Cierre; supervisa: boolean }) {
  if (!supervisa || cierre.anulado) return null;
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
  // RLS decide: uno de otro local no existe para quien mira.
  const { cliente, estado, datos } = await exigirPaginaYLeer('caja', (c) => leerElCierre(c, id));
  if (!datos) notFound();
  const supervisa = puedeEntrar(estado, 'encargado');
  const { cierre } = datos;
  const totales = totalesDelCierre(cierre.medios);
  const { ventas, sacado } = await loDelTurno(cliente, cierre, supervisa);
  return (
    <Escena
      titulo="Cierre de caja"
      subtitulo="El resultado del turno, medio por medio."
      icono={Calculator}
      arriba={
        <Volver href={supervisa ? '/admin/caja/control' : '/admin/caja/mis-cierres'}>
          {supervisa ? 'Control de cierres' : 'Cierres'}
        </Volver>
      }
      acciones={<Acciones cierre={cierre} supervisa={supervisa} />}
      ayuda={supervisa ? 'control' : 'caja'}
    >
      {supervisa ? null : (
        <Aviso icono={MessageCircleWarning}>
          ¿Algo está mal? Avisale al encargado o a un administrador: lo corrige desde el control de
          cierres.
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
        <SacadoDelCierre filas={sacado} />
        <VentasDelTurno filas={ventas.filas} tipos={ventas.tipos} />
      </Grilla>
    </Escena>
  );
}
