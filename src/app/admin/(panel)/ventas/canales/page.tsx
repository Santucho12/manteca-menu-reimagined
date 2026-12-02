import type { Metadata } from 'next';
import { ListOrdered, Plus, Store } from 'lucide-react';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { canalesDeVenta } from '@/lib/ventas/consultas';
import { FormularioDeCanal } from './FormularioDeCanal';
import { ListaOrdenable } from './ListaOrdenable';

export const metadata: Metadata = { title: 'Tipos de venta' };

export default async function TiposDeVenta() {
  const { datos: canales } = await exigirPaginaYLeer('admin', canalesDeVenta);
  return (
    <Escena
      titulo="Tipos de venta"
      subtitulo="Por dónde se vende: se elige en Vender al cobrar."
      icono={Store}
      arriba={<Volver href="/admin/ventas">Ventas</Volver>}
      ayuda="canales"
    >
      <Grilla>
        <Bloque
          ancho="dosTercios"
          lleno
          titulo="En el orden de Vender"
          nota="Arrastrá desde la manija para ordenarlos."
          icono={ListOrdered}
          tono="violeta"
          accion={
            <Chip>
              {canales.length} {canales.length === 1 ? 'tipo' : 'tipos'}
            </Chip>
          }
        >
          <ListaOrdenable canales={canales} />
        </Bloque>
        <Bloque
          ancho="tercio"
          titulo="Sumar uno"
          nota="Aparece en Vender al cobrar."
          icono={Plus}
          tono="bien"
        >
          <FormularioDeCanal />
        </Bloque>
      </Grilla>
    </Escena>
  );
}
