import { PackageCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { compraPorId } from '@/lib/compras/consultas';
import { formasParaComprar } from '@/lib/compras/formas';
import { inicialDeLaCompra } from '@/lib/compras/pantalla';
import { diaEnArgentina } from '@/lib/fechas';
import { proveedoresParaElegir } from '@/lib/materia-prima/consultas';
import { FormularioDeCompra } from './FormularioDeCompra';

export const metadata: Metadata = { title: 'Cargar con lo que vino' };

type Parametros = {
  searchParams: Promise<{ pedido?: string; proveedor?: string; fecha?: string }>;
};

/** La mercadería con lo que vino (pedido 118): de Cargar gasto, o al recibir un pedido. */
export default async function CargarConLoQueVino({ searchParams }: Parametros) {
  const { pedido: pedidoId = '', proveedor, fecha } = await searchParams;
  const hoy = diaEnArgentina(new Date());
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([proveedoresParaElegir(c, null), formasParaComprar(c), compraPorId(c, pedidoId)]),
  );
  const [proveedores, formas, compra] = datos;
  // Con ?pedido= se recibe ese pedido: viene cargado con lo que se pidió.
  const pedido = compra && compra.estado === 'pedida' && !compra.anulado ? compra : null;
  // El de un proveedor desactivado no se puede recibir: en su ficha dice por qué (pedido 124).
  if (pedido && !proveedores.some((p) => p.id === pedido.proveedorId)) {
    redirect(`/admin/proveedores/${pedido.proveedorId}`);
  }
  const opciones = [
    { valor: '', texto: 'Elegí el proveedor' },
    ...proveedores.map((p) => ({ valor: p.id, texto: p.nombre })),
  ];
  return (
    <Escena
      titulo={pedido ? `Recibir el pedido de ${pedido.proveedor}` : 'Cargar con lo que vino'}
      subtitulo="Lo que llegó de verdad y a qué precio, con impuestos: actualiza lo que cuesta cada insumo."
      icono={PackageCheck}
      arriba={<Volver href="/admin/gastos">Gastos</Volver>}
      ayuda="gastos"
    >
      <FormularioDeCompra
        inicial={inicialDeLaCompra(hoy, pedido, formas, { proveedorId: proveedor, fecha })}
        proveedores={opciones}
        formas={formas}
        hoy={hoy}
      />
    </Escena>
  );
}
