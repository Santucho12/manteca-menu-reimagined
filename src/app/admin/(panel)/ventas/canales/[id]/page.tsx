import type { Metadata } from 'next';
import { Pencil, Power, Store } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { canalesDeVenta } from '@/lib/ventas/consultas';
import { FormularioDeCanal } from '../FormularioDeCanal';
import { EstadoDelCanal } from './EstadoDelCanal';

export const metadata: Metadata = { title: 'Tipo de venta' };

export default async function TipoDeVenta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos: canales } = await exigirPaginaYLeer('admin', canalesDeVenta);
  // Son pocos: se buscan en la lista.
  const canal = canales.find((c) => c.id === id);
  if (!canal) notFound();
  return (
    <Escena
      titulo={canal.nombre}
      subtitulo="Renombralo o apagalo."
      icono={Store}
      arriba={<Volver href="/admin/ventas/canales">Tipos de venta</Volver>}
      acciones={canal.activo ? <Chip tono="bien">Prendido</Chip> : <Chip>Apagado</Chip>}
      ayuda="canales"
    >
      <Grilla>
        <Bloque ancho="mitad" titulo="Nombre" icono={Pencil} tono="violeta">
          <FormularioDeCanal id={canal.id} inicial={canal.nombre} />
        </Bloque>
        <Bloque
          ancho="mitad"
          titulo="Prendido o apagado"
          nota="Apagarlo no cambia las ventas que ya lo usan: solo deja de ofrecerse al cobrar."
          icono={Power}
          tono={canal.activo ? 'bien' : 'apagado'}
        >
          <EstadoDelCanal id={canal.id} activo={canal.activo} />
        </Bloque>
      </Grilla>
    </Escena>
  );
}
