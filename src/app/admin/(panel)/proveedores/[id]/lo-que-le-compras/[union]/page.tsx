import { Package } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { ultimosPrecios } from '@/lib/compras/formas';
import { montoParaEditar } from '@/lib/gastos/plata';
import { claveDePrecio, precioQueSeVe, textoDelPrecio } from '@/lib/materia-prima/precios';
import { formatearPesos } from '@/lib/plata';
import { proveedorPorId } from '@/lib/proveedores/consultas';
import { loQueLeCompras } from '@/lib/proveedores/uniones';
import { FormularioDePrecio } from '../FormularioDePrecio';

export const metadata: Metadata = { title: 'Qué le comprás' };

type Parametros = { params: Promise<{ id: string; union: string }> };

export default async function EditarUnion({ params }: Parametros) {
  const { id, union: unionId } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([proveedorPorId(c, id), loQueLeCompras(c, id), ultimosPrecios(c)]),
  );
  const [proveedor, uniones, precios] = datos;
  const union = uniones.find((u) => u.unionId === unionId);
  if (!proveedor || !union) notFound();
  const hoy = precioQueSeVe(
    union.referenciaCentavos,
    precios.get(claveDePrecio(union.formaId, proveedor.id)),
  );
  const titulo = `${union.insumo} · ${union.comoSeCompra}`;
  return (
    <Escena
      titulo={titulo}
      subtitulo={
        union.activo
          ? `Lo que le comprás a ${proveedor.nombre}.`
          : `Ya no se le compra a ${proveedor.nombre}: no aparece al cargarle una compra.`
      }
      icono={Package}
      arriba={<Volver href={`/admin/proveedores/${proveedor.id}`}>{proveedor.nombre}</Volver>}
      ayuda="proveedores"
    >
      <FormularioDePrecio
        union={{ id: union.unionId, activo: union.activo, titulo }}
        proveedorId={proveedor.id}
        inicial={{
          precio:
            union.referenciaCentavos === null ? '' : montoParaEditar(union.referenciaCentavos),
        }}
        hoy={{
          monto: hoy.centavos === null ? 'Sin precio' : formatearPesos(hoy.centavos),
          origen: textoDelPrecio(hoy),
        }}
      />
    </Escena>
  );
}
