import { Info, PackageCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Aviso, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { adondeVolver, compraParaEditar, desdeDonde } from '@/lib/compras/edicion';
import { formasParaComprar } from '@/lib/compras/formas';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { FormularioDeLoQueVino } from './FormularioDeLoQueVino';

export const metadata: Metadata = { title: 'Editar lo que vino' };

type Parametros = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pagar?: string; desde?: string }>;
};

/**
 * Editar lo que vino (Santiago, 2026-11-30, pedido 190): al llegar, antes, al pagar o después.
 * Vive en Compras desde el pedido 199.
 */
export default async function EditarLoQueVino({ params, searchParams }: Parametros) {
  const [{ id }, busqueda] = await Promise.all([params, searchParams]);
  const { datos } = await exigirPaginaYLeer('encargado', async (c) => {
    const compra = await compraParaEditar(c, id);
    const suyas = compra?.inicial.renglones.map((r) => r.formaId) ?? [];
    return [compra, await formasParaComprar(c, suyas)] as const;
  });
  const [compra, formas] = datos;
  if (!compra) notFound();
  const desde = desdeDonde(busqueda);
  const volver = adondeVolver(compra, desde);
  const factura = compra.factura ? ` · Factura ${compra.factura}` : '';
  return (
    <Escena
      titulo="Editar lo que vino"
      subtitulo={`${compra.proveedor} · ${fechaParaMostrar(compra.fecha)}${factura}`}
      icono={PackageCheck}
      arriba={<Volver href={volver}>Volver</Volver>}
      ayuda="compras"
    >
      {compra.pagada ? (
        <Aviso icono={Info}>
          Ya está pagada: lo pagado no cambia solo. Si lo que vino no da lo mismo, elegí qué pasó
          con la diferencia.
        </Aviso>
      ) : null}
      <FormularioDeLoQueVino compra={compra} formas={formas} desde={desde} volver={volver} />
    </Escena>
  );
}
