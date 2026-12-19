import type { Metadata } from 'next';
import { Pencil } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { cierrePorId } from '@/lib/caja/consultas';
import { categoriasDeGastoParaCaja } from '@/lib/caja/consultasDeTurnos';
import { datosParaEditar } from '@/lib/caja/paraEditar';
import { canalesDeVenta } from '@/lib/ventas/consultas';
import { Carga } from '../../../Carga';

export const metadata: Metadata = { title: 'Editar cierre' };

export default async function EditarCierre({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Solo el admin corrige un cierre guardado, y uno anulado no se edita.
  const { datos } = await exigirPaginaYLeer('encargado', async (cliente) => {
    const [cierre, categorias, canales] = await Promise.all([
      cierrePorId(cliente, id),
      categoriasDeGastoParaCaja(cliente),
      canalesDeVenta(cliente),
    ]);
    return {
      cierre,
      categorias,
      controlados: new Set(canales.filter((c) => c.seControla).map((c) => c.id)),
    };
  });
  if (!datos.cierre || datos.cierre.anulado) notFound();
  const { categorias, controlados } = datos;
  // Un tipo que dejó de controlarse no se vuelve a pedir: la base rechazaría guardarlo.
  const cierre = {
    ...datos.cierre,
    controles: datos.cierre.controles.filter((c) => controlados.has(c.canalId)),
  };
  return (
    <Escena
      titulo="Editar el cierre"
      subtitulo="Corregí lo que haga falta: el resultado se vuelve a calcular con las ventas del turno."
      icono={Pencil}
      arriba={<Volver href={`/admin/caja/cierres/${cierre.id}`}>El cierre</Volver>}
      ayuda="control"
    >
      <Carga
        id={cierre.id}
        inicial={datosParaEditar(cierre)}
        tipos={cierre.controles.map((c) => ({ canalId: c.canalId, nombre: c.tipo }))}
        categorias={categorias}
      />
    </Escena>
  );
}
