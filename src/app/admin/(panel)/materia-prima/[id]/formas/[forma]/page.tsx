import { ShoppingCart } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { vueltaDeLasFormas } from '@/lib/materia-prima/alta';
import { insumoPorId } from '@/lib/materia-prima/consultas';
import { datosDeFormaParaEditar } from '@/lib/materia-prima/esquemas';
import { EstadoDeLaForma } from '../../../Estados';
import { FormularioDeForma } from '../../../FormularioDeForma';

export const metadata: Metadata = { title: 'Editar forma de compra' };

type Parametros = {
  params: Promise<{ id: string; forma: string }>;
  searchParams: Promise<{ desde?: string | string[] }>;
};

export default async function EditarForma({ params, searchParams }: Parametros) {
  const [{ id, forma: formaId }, { desde }] = await Promise.all([params, searchParams]);
  const { datos: insumo } = await exigirPaginaYLeer('encargado', (c) => insumoPorId(c, id));
  const forma = insumo?.formas.find((f) => f.id === formaId);
  if (!insumo || !forma) notFound();
  const volver = vueltaDeLasFormas(insumo.id, desde);
  return (
    <Escena
      titulo={forma.como_se_compra}
      subtitulo={
        forma.activo
          ? `Cómo se compra ${insumo.nombre}.`
          : 'Desactivada: no cuenta para el costo del insumo.'
      }
      icono={ShoppingCart}
      arriba={<Volver href={volver}>{insumo.nombre}</Volver>}
      ayuda="materia-prima"
    >
      <FormularioDeForma
        insumo={{ id: insumo.id, nombre: insumo.nombre, unidad: insumo.unidad_de_uso }}
        inicial={datosDeFormaParaEditar(forma)}
        id={forma.id}
        volver={volver}
        pie={<EstadoDeLaForma id={forma.id} activo={forma.activo} />}
      />
    </Escena>
  );
}
