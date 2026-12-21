import type { Metadata } from 'next';
import { Receipt } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Anular } from '@/components/bento/Anular';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { CargadoPor } from '@/components/panel/CargadoPor';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { detalleDelGasto } from '@/lib/compras/detalle';
import { diaEnArgentina } from '@/lib/fechas';
import {
  gastoPorId,
  opcionesDeGasto,
  recurrentePorId,
  type Gasto,
  type OpcionDeCategoria,
} from '@/lib/gastos/consultas';
import { esDeCaja } from '@/lib/gastos/deCaja';
import { datosDeGastoParaEditar } from '@/lib/gastos/esquemas';
import { textosDeLaFicha } from '@/lib/gastos/ficha';
import type { Cliente } from '@/lib/supabase/cliente';
import { anularGastoDesdeElPanel } from '../acciones';
import { anularCompraDesdeElPanel } from '../../compras/acciones';
import { FormularioDeGasto } from '../FormularioDeGasto';
import { categoriasSinMercaderia } from '@/lib/gastos/sinMercaderia';
import { LoQueVino } from './LoQueVino';
import { Avisos, GastoAnulado, NotaDeCredito, type FijoDelGasto } from './PartesDelGasto';

export const metadata: Metadata = { title: 'Gasto' };

/** El nombre del fijo que cargó el gasto: su descripción, o su categoría. */
async function fijoDelGasto(
  cliente: Cliente,
  gasto: Gasto,
  categorias: OpcionDeCategoria[],
): Promise<FijoDelGasto> {
  if (!gasto.recurrente_id) return null;
  const fijo = await recurrentePorId(cliente, gasto.recurrente_id);
  if (!fijo) return null;
  const categoria = categorias.find((c) => c.id === fijo.categoria_id)?.nombre ?? 'Gasto fijo';
  return { id: fijo.id, nombre: fijo.descripcion ?? categoria };
}

const leer = (id: string) => (cliente: Cliente) =>
  Promise.all([gastoPorId(cliente, id), opcionesDeGasto(cliente), detalleDelGasto(cliente, id)]);

export default async function FichaDeGasto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { cliente, datos: leidos } = await exigirPaginaYLeer('encargado', leer(id));
  const [gasto, opciones, detalle] = leidos;
  if (!gasto) notFound();
  const fijo = await fijoDelGasto(cliente, gasto, opciones.categorias);
  const datos = datosDeGastoParaEditar(gasto);
  // Sin clasificar no se ofrece: el selector arranca vacío y pide elegir una categoría.
  const seOfrece = opciones.categorias.some((categoria) => categoria.id === datos.categoriaId);
  const inicial = {
    ...datos,
    categoriaId: seOfrece ? datos.categoriaId : '',
    seRepite: 'no' as const,
    yaPagado: 'si' as const,
  };
  const pie = (
    <div className="mt-5 border-t border-slate-100 pt-4 text-[13px]">
      <CargadoPor cliente={cliente} tabla="gastos" id={gasto.id} />
    </div>
  );
  // Lo que salió de un cierre se corrige anulando el cierre; lo anotado en el turno, desde Caja.
  const anulable = !gasto.anulado && !esDeCaja(gasto);
  const textos = textosDeLaFicha(gasto, detalle !== null);
  return (
    <Escena
      titulo={textos.titulo}
      subtitulo={textos.subtitulo}
      icono={Receipt}
      arriba={<Volver href="/admin/gastos">Gastos</Volver>}
      acciones={
        anulable ? (
          <Anular
            id={detalle ? detalle.compraId : gasto.id}
            anular={detalle ? anularCompraDesdeElPanel : anularGastoDesdeElPanel}
            titulo={textos.anular.titulo}
            aviso={textos.anular.aviso}
          />
        ) : null
      }
      ayuda="gastos"
    >
      <Avisos gasto={gasto} fijo={fijo} deCompra={detalle !== null} />
      <LoQueVino detalle={detalle} pagadoCentavos={gasto.monto_centavos} anulado={gasto.anulado} />
      {gasto.anulado ? (
        <GastoAnulado gasto={gasto} pie={pie} {...opciones} />
      ) : gasto.es_nota_de_credito ? (
        <NotaDeCredito gasto={gasto} pie={pie} proveedores={opciones.proveedores} />
      ) : (
        <FormularioDeGasto
          inicial={inicial}
          id={gasto.id}
          deCaja={esDeCaja(gasto)}
          deCompra={detalle !== null}
          hoy={diaEnArgentina(new Date())}
          pie={pie}
          creditoUsadoCentavos={gasto.credito_usado_centavos}
          {...opciones}
          categorias={categoriasSinMercaderia(opciones.categorias, datos.categoriaId)}
        />
      )}
    </Escena>
  );
}
