import { Receipt } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { gastoParaCompra } from '@/lib/compras/consultas';
import { formasParaComprar } from '@/lib/compras/formas';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { proveedoresParaElegir } from '@/lib/materia-prima/consultas';
import { formatearPesos } from '@/lib/plata';
import { FormularioDesdeGasto } from '../../OtrosFormularios';

export const metadata: Metadata = { title: 'Es una compra' };

export default async function EsUnaCompra({ params }: { params: Promise<{ gasto: string }> }) {
  const { gasto: gastoId } = await params;
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([
      gastoParaCompra(c, gastoId),
      proveedoresParaElegir(c, null),
      formasParaComprar(c),
    ]),
  );
  const [gasto, proveedores, formas] = datos;
  if (!gasto) notFound();
  const resumen = `${gasto.descripcion ?? 'Gasto de la caja'} · ${fechaParaMostrar(gasto.fecha)} · ${formatearPesos(gasto.montoCentavos)}`;
  const opciones = [
    { valor: '', texto: 'Elegí el proveedor' },
    ...proveedores.map((p) => ({ valor: p.id, texto: p.nombre })),
  ];
  return (
    <Escena
      titulo="Es una compra"
      subtitulo="Cargá lo que se compró con la caja, sin crear otro gasto."
      icono={Receipt}
      arriba={<Volver href="/admin/gastos">Gastos</Volver>}
      ayuda="compras"
    >
      <FormularioDesdeGasto
        gasto={{ id: gasto.id, resumen }}
        proveedores={opciones}
        formas={formas}
      />
    </Escena>
  );
}
