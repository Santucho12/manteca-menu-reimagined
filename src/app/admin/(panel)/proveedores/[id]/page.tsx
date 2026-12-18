import type { Metadata } from 'next';
import {
  CalendarRange,
  ClipboardList,
  ShoppingCart,
  Contact,
  Hourglass,
  MessageCircle,
  Pencil,
  ReceiptText,
  Truck,
  TriangleAlert,
  Wallet,
} from 'lucide-react';
import { notFound } from 'next/navigation';
import { esId } from '@/lib/panel/esId';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Aviso, Dato, Datos, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { altaDe } from '@/lib/auditoria/consultas';
import { ultimosPrecios } from '@/lib/compras/consultas';
import { pedidosDelProveedor } from '@/lib/compras/detalle';
import { loQueLeCompras } from '@/lib/proveedores/uniones';
import { diaEnArgentina } from '@/lib/fechas';
import { listarGastos } from '@/lib/gastos/consultas';
import { pagosPendientes } from '@/lib/gastos/pagos';
import { nombreDelMes } from '@/lib/gastos/meses';
import {
  cuantosPagadosDelAnio,
  idsPorPagarDelProveedor,
  porPagarPorProveedor,
  recurrentesActivosDelProveedor,
  totalesDelProveedor,
} from '@/lib/gastos/proveedores';
import { formatearPesos } from '@/lib/plata';
import { proveedorPorId, type Proveedor } from '@/lib/proveedores/consultas';
import { deudasDelProveedor, textoDePedidosPendientes } from '@/lib/proveedores/ficha';
import { textoDePorPagar } from '@/lib/proveedores/pantalla';
import { numeroDePagina, unValor } from '@/lib/usuarios/presentacion';
import { telefonoParaMostrar, urlDeWhatsApp } from '@/lib/proveedores/telefono';
import type { Cliente } from '@/lib/supabase/cliente';
import { EstadoDelProveedor } from '../EstadoDelProveedor';
import { LoPagado } from './LoPagado';
import { LoQueLeCompras } from './LoQueLeCompras';
import { LoQueLeDebes } from './LoQueLeDebes';
import { NotaDeCredito } from './NotaDeCredito';
import { saldosAFavor } from '@/lib/proveedores/notasDeCredito';

export const metadata: Metadata = { title: 'Proveedor' };

// Todo en una tanda: cada viaje a la base suma tiempo.
// Lo del bloque de plata: lo pagado de a paginas y lo que se le debe (pedido 124).
async function leerLaPlata(cliente: Cliente, id: string, hoy: string, pagina: number) {
  const anio = hoy.slice(0, 4);
  const delAnio = { desde: `${anio}-01-01`, hasta: `${anio}-12-31`, proveedorId: id, pagina };
  const [gastos, cuantos, pendientes, suyas, saldos] = await Promise.all([
    listarGastos(cliente, delAnio),
    cuantosPagadosDelAnio(cliente, id, hoy),
    pagosPendientes(cliente),
    idsPorPagarDelProveedor(cliente, id),
    saldosAFavor(cliente),
  ]);
  const deudas = deudasDelProveedor(pendientes, suyas, hoy);
  return { gastos, cuantos, deudas, saldoCentavos: saldos.get(id) ?? 0 };
}

async function leer(cliente: Cliente, id: string, hoy: string, pagina: number) {
  const [proveedor, recurrentes, porProveedor, totales, plata, pedidos, uniones, precios, alta] =
    await Promise.all([
      proveedorPorId(cliente, id),
      recurrentesActivosDelProveedor(cliente, id),
      porPagarPorProveedor(cliente),
      totalesDelProveedor(cliente, id, hoy),
      leerLaPlata(cliente, id, hoy, pagina),
      pedidosDelProveedor(cliente, id),
      loQueLeCompras(cliente, id),
      ultimosPrecios(cliente),
      altaDe(cliente, 'proveedores', id),
    ]);
  return {
    proveedor,
    recurrentes,
    porPagar: porProveedor.get(id) ?? 0,
    totales,
    plata,
    pedidos,
    uniones,
    precios,
    alta,
  };
}

const NADA = <span className="font-normal text-slate-300">—</span>;

/** El contacto del proveedor y quién lo cargó. */
function Contacto({
  proveedor,
  alta,
}: {
  proveedor: Proveedor;
  alta: { persona: string; fecha: string } | null;
}) {
  return (
    <Bloque ancho="tercio" titulo="Contacto" icono={Contact} tono="violeta">
      <Datos>
        <Dato titulo="Teléfono">
          {proveedor.telefono ? telefonoParaMostrar(proveedor.telefono) : NADA}
        </Dato>
        <Dato titulo="Ubicación">{proveedor.ubicacion ?? NADA}</Dato>
        <Dato titulo="Observaciones">
          <span className="whitespace-pre-line">{proveedor.observaciones ?? NADA}</span>
        </Dato>
      </Datos>
      <div className="mt-5 space-y-2">
        <EstadoDelProveedor id={proveedor.id} activo={proveedor.activo} />
        {alta ? (
          <p className="text-center text-xs text-slate-400">
            Cargado por {alta.persona} el {alta.fecha}
          </p>
        ) : null}
      </div>
    </Bloque>
  );
}

function Acciones({ proveedor }: { proveedor: Proveedor }) {
  return (
    <>
      {proveedor.telefono ? (
        <a
          href={urlDeWhatsApp(proveedor.telefono)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(5,150,105,0.7)] transition-all hover:bg-emerald-500"
        >
          <MessageCircle size={17} aria-hidden="true" /> WhatsApp
        </a>
      ) : null}
      {proveedor.activo ? (
        <BotonEnlace href={`/admin/compras/nueva?proveedor=${proveedor.id}`} icono={ShoppingCart}>
          Nueva compra
        </BotonEnlace>
      ) : null}
      <BotonEnlace href={`/admin/proveedores/${proveedor.id}/editar`} icono={Pencil}>
        Editar
      </BotonEnlace>
    </>
  );
}

type PropsDeAvisos = { recurrentes: number; porPagar: number; pedidos: number };

/** Lo que conviene saber antes de desactivarlo. */
function AvisosAntesDeDesactivar({ recurrentes, porPagar, pedidos }: PropsDeAvisos) {
  const fijos = recurrentes === 1 ? '1 gasto fijo activo' : `${recurrentes} gastos fijos activos`;
  const deuda = textoDePorPagar(porPagar);
  const sinRecibir = textoDePedidosPendientes(pedidos);
  return (
    <>
      {recurrentes > 0 ? (
        <Aviso tono="naranja" icono={TriangleAlert}>
          Tiene {fijos}. Si lo desactivás, se siguen cargando: pausalos desde Gastos fijos si ya no
          le pagás.
        </Aviso>
      ) : null}
      {deuda ? (
        <Aviso tono="naranja" icono={Hourglass}>
          {deuda}
        </Aviso>
      ) : null}
      {sinRecibir ? (
        <Aviso tono="naranja" icono={ClipboardList}>
          {sinRecibir}
        </Aviso>
      ) : null}
    </>
  );
}

type PropsDeLaFicha = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pagina?: string }>;
};

export default async function FichaDelProveedor({ params, searchParams }: PropsDeLaFicha) {
  const { id } = await params;
  if (!esId(id)) notFound();
  const pagina = numeroDePagina(unValor((await searchParams).pagina));
  const hoy = diaEnArgentina(new Date());
  const { datos } = await exigirPaginaYLeer('admin', (c) => leer(c, id, hoy, pagina));
  const { proveedor, recurrentes, porPagar, totales, plata, pedidos, uniones, precios, alta } =
    datos;
  if (!proveedor) notFound();
  return (
    <Escena
      titulo={proveedor.nombre}
      subtitulo={
        proveedor.activo
          ? 'Sus datos, lo que le pagaste y lo que le comprás.'
          : 'Desactivado: no aparece para elegir en un gasto nuevo.'
      }
      icono={Truck}
      arriba={<Volver href="/admin/proveedores">Proveedores</Volver>}
      acciones={<Acciones proveedor={proveedor} />}
      ayuda="proveedores"
    >
      <div className="space-y-4">
        {proveedor.activo ? (
          <AvisosAntesDeDesactivar
            recurrentes={recurrentes}
            porPagar={porPagar}
            pedidos={pedidos.length}
          />
        ) : null}
        <Grilla>
          <Cifra
            ancho="tercio"
            etiqueta={`Pagado en ${nombreDelMes(hoy.slice(0, 7))}`}
            valor={formatearPesos(totales.mesCentavos)}
            icono={Wallet}
            tono="violeta"
          />
          <Cifra
            ancho="tercio"
            etiqueta={`Pagado en ${hoy.slice(0, 4)}`}
            valor={formatearPesos(totales.anioCentavos)}
            icono={CalendarRange}
            tono="azul"
          />
          <Cifra
            ancho="tercio"
            etiqueta="Por pagar"
            valor={formatearPesos(porPagar)}
            icono={Hourglass}
            tono={porPagar > 0 ? 'naranja' : 'apagado'}
          />
          {/* Qué le comprás y lo que le pediste; lo que le compraste está en Lo pagado (pedido 118). */}
          <div className="bloque-lleno space-y-4 md:col-span-6 xl:col-span-8">
            <LoQueLeDebes deudas={plata.deudas} proveedorId={proveedor.id} hoy={hoy} />
            <Bloque lleno titulo="Notas de crédito" icono={ReceiptText} tono="bien">
              <NotaDeCredito
                proveedorId={proveedor.id}
                hoy={hoy}
                saldoCentavos={plata.saldoCentavos}
              />
            </Bloque>
            <LoQueLeCompras
              proveedorId={proveedor.id}
              uniones={uniones}
              precios={precios}
              puedeSumar={proveedor.activo}
            />
          </div>
          <Contacto proveedor={proveedor} alta={alta} />
          <LoPagado proveedorId={proveedor.id} gastos={plata.gastos} cuantos={plata.cuantos} />
        </Grilla>
      </div>
    </Escena>
  );
}
