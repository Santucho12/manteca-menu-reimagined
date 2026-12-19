import { ShoppingCart } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { compraPorId } from '@/lib/compras/consultas';
import { formasParaComprar } from '@/lib/compras/formas';
import { compraNueva, compraRepetida } from '@/lib/compras/nueva';
import { diaEnArgentina } from '@/lib/fechas';
import { teDeben } from '@/lib/inicio/lecturasDeProveedores';
import { proveedoresParaElegir } from '@/lib/materia-prima/consultas';
import { FormularioDeCompras } from './FormularioDeCompras';

export const metadata: Metadata = { title: 'Nueva compra' };

type Parametros = {
  searchParams: Promise<{ proveedor?: string; forma?: string; repetir?: string }>;
};

/**
 * Nueva compra (pedido 199): desde la ficha de un proveedor llega con él elegido; desde Materia
 * prima, también con el artículo.
 */
export default async function NuevaCompra({ searchParams }: Parametros) {
  const { proveedor, forma, repetir } = await searchParams;
  const { datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([
      proveedoresParaElegir(c, null),
      formasParaComprar(c),
      teDeben(c),
      repetir ? compraPorId(c, repetir) : Promise.resolve(null),
    ]),
  );
  const [proveedores, formas, aFavor, anterior] = datos;
  const hoy = diaEnArgentina(new Date());
  // Solo uno que se puede elegir: el de un enlace viejo o desactivado no arranca elegido.
  const proveedorId = proveedores.some((p) => p.id === proveedor) ? proveedor : undefined;
  // Volver a pedir (pedido 203): solo a un proveedor que se puede elegir.
  const repetible = anterior && proveedores.some((p) => p.id === anterior.proveedorId);
  const primera = repetible
    ? compraRepetida(hoy, formas, crypto.randomUUID(), {
        proveedorId: anterior.proveedorId,
        renglones: anterior.renglonesDeLaCompra,
      })
    : compraNueva(hoy, formas, crypto.randomUUID(), { proveedorId, formaId: forma });
  const lista = [
    { valor: '', texto: 'Elegí el proveedor' },
    ...proveedores.map((p) => ({ valor: p.id, texto: p.nombre })),
  ];
  return (
    <Escena
      titulo="Nueva compra"
      subtitulo="Lo que le pedís a cada proveedor, a qué precio y cómo lo pagás."
      icono={ShoppingCart}
      arriba={<Volver href="/admin/compras">Compras</Volver>}
      ayuda="compras"
    >
      <FormularioDeCompras
        inicial={{ compras: [primera] }}
        proveedores={lista}
        formas={formas}
        aFavor={aFavor}
        hoy={hoy}
      />
    </Escena>
  );
}
