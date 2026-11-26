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
import { FormularioDesdeGasto } from '../../mercaderia/OtrosFormularios';

export const metadata: Metadata = { title: 'Agregar qué vino' };

/** Lo que vino en un gasto de Mercadería que ya existe, sin crear otro gasto (pedido 118). */
export default async function AgregarQueVino({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([gastoParaCompra(c, id), proveedoresParaElegir(c, null), formasParaComprar(c)]),
  );
  const [gasto, proveedores, formas] = datos;
  if (!gasto) notFound();
  const resumen = `${gasto.descripcion ?? 'Mercadería'} · ${fechaParaMostrar(gasto.fecha)} · ${formatearPesos(gasto.montoCentavos)}`;
  const opciones = [
    { valor: '', texto: 'Elegí el proveedor' },
    ...proveedores.map((p) => ({ valor: p.id, texto: p.nombre })),
  ];
  return (
    <Escena
      titulo="Agregar qué vino"
      subtitulo="Lo que llegó en este gasto: el monto no cambia y cada insumo toma su precio."
      icono={Receipt}
      arriba={<Volver href={`/admin/gastos/${gasto.id}`}>El gasto</Volver>}
      ayuda="gastos"
    >
      <FormularioDesdeGasto
        gasto={{ id: gasto.id, resumen }}
        proveedores={opciones}
        formas={formas}
      />
    </Escena>
  );
}
