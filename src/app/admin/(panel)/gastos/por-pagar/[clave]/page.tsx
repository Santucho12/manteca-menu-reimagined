import type { Metadata } from 'next';
import { categoriasSinMercaderia } from '@/lib/gastos/sinMercaderia';
import { Hourglass } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { compraPorId } from '@/lib/compras/consultas';
import { diaEnArgentina } from '@/lib/fechas';
import { opcionesDeGasto } from '@/lib/gastos/consultas';
import { porPagarParaEditar } from '@/lib/gastos/editarPorPagar';
import { centavosDeMonto } from '@/lib/gastos/plata';
import type { Cliente } from '@/lib/supabase/cliente';
import { LoQueVinoPorPagar } from '../../[id]/LoQueVino';
import { FormularioDePorPagar } from './FormularioDePorPagar';

export const metadata: Metadata = { title: 'Por pagar' };

const leer = (clave: string) => async (cliente: Cliente) => {
  const [porPagar, opciones] = await Promise.all([
    porPagarParaEditar(cliente, clave),
    opcionesDeGasto(cliente),
  ]);
  const compra = porPagar?.compraId ? await compraPorId(cliente, porPagar.compraId) : null;
  return { porPagar, opciones, compra };
};

export default async function EditarPorPagar({ params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', leer(decodeURIComponent(clave)));
  const { porPagar, opciones, compra } = datos;
  if (!porPagar) notFound();
  const debeCentavos = centavosDeMonto(porPagar.inicial.monto) ?? 0;
  return (
    <Escena
      titulo={porPagar.inicial.descripcion || 'Por pagar'}
      subtitulo="Todavía no se pagó: corregí lo que haga falta."
      icono={Hourglass}
      arriba={<Volver href="/admin/gastos">Gastos</Volver>}
      ayuda="gastos"
    >
      {compra ? <LoQueVinoPorPagar compra={compra} debeCentavos={debeCentavos} /> : null}
      <FormularioDePorPagar
        {...porPagar}
        {...opciones}
        categorias={categoriasSinMercaderia(opciones.categorias, porPagar.inicial.categoriaId)}
        hoy={diaEnArgentina(new Date())}
      />
    </Escena>
  );
}
