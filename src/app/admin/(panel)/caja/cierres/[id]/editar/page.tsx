import type { Metadata } from 'next';
import { Pencil } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { cierrePorId } from '@/lib/caja/consultas';
import { categoriasDeGastoParaCaja } from '@/lib/caja/consultasDeTurnos';
import { datosParaEditar } from '@/lib/caja/paraEditar';
import { Carga } from '../../../Carga';

export const metadata: Metadata = { title: 'Editar cierre' };

export default async function EditarCierre({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Solo el admin corrige un cierre guardado, y uno anulado no se edita.
  const { datos } = await exigirPaginaYLeer('admin', async (cliente) => {
    const [cierre, categorias] = await Promise.all([
      cierrePorId(cliente, id),
      categoriasDeGastoParaCaja(cliente),
    ]);
    return { cierre, categorias };
  });
  if (!datos.cierre || datos.cierre.anulado) notFound();
  const { cierre, categorias } = datos;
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
