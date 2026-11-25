import { PackageCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { compraPorId } from '@/lib/compras/consultas';
import { formasParaComprar } from '@/lib/compras/formas';
import { inicialDeLaCompra } from '@/lib/compras/pantalla';
import { diaEnArgentina } from '@/lib/fechas';
import { proveedoresParaElegir } from '@/lib/materia-prima/consultas';
import { FormularioDeCompra } from '../FormularioDeCompra';

export const metadata: Metadata = { title: 'Cargar compra' };

type Parametros = { searchParams: Promise<{ pedido?: string }> };

export default async function CargarCompra({ searchParams }: Parametros) {
  const { pedido: pedidoId = '' } = await searchParams;
  const hoy = diaEnArgentina(new Date());
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([proveedoresParaElegir(c, null), formasParaComprar(c), compraPorId(c, pedidoId)]),
  );
  const [proveedores, formas, compra] = datos;
  // Con ?pedido= se recibe ese pedido: viene cargado con lo que se pidió.
  const pedido = compra && compra.estado === 'pedida' && !compra.anulado ? compra : null;
  const opciones = [
    { valor: '', texto: 'Elegí el proveedor' },
    ...proveedores.map((p) => ({ valor: p.id, texto: p.nombre })),
  ];
  return (
    <Escena
      titulo={pedido ? `Recibir el pedido de ${pedido.proveedor}` : 'Cargar compra'}
      subtitulo="Cargá lo que llegó de verdad y a qué precio, con impuestos."
      icono={PackageCheck}
      arriba={<Volver href="/admin/compras">Compras</Volver>}
      ayuda="compras"
    >
      <FormularioDeCompra
        inicial={inicialDeLaCompra(hoy, pedido, formas)}
        proveedores={opciones}
        formas={formas}
        hoy={hoy}
      />
    </Escena>
  );
}
