import type { Metadata } from 'next';
import {
  CalendarRange,
  CheckCircle2,
  Contact,
  Hourglass,
  MessageCircle,
  Pencil,
  ShoppingCart,
  Truck,
  TriangleAlert,
  Wallet,
} from 'lucide-react';
import { notFound } from 'next/navigation';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Aviso, Chip, Dato, Datos, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { altaDe } from '@/lib/auditoria/consultas';
import { comprasDelProveedor, ultimosPrecios } from '@/lib/compras/consultas';
import { loQueLeCompras } from '@/lib/proveedores/uniones';
import { diaEnArgentina } from '@/lib/fechas';
import { listarGastos, type FilaDeGasto } from '@/lib/gastos/consultas';
import { nombreDelMes } from '@/lib/gastos/meses';
import {
  porPagarPorProveedor,
  recurrentesActivosDelProveedor,
  totalesDelProveedor,
} from '@/lib/gastos/proveedores';
import { formatearPesos } from '@/lib/plata';
import { proveedorPorId, type Proveedor } from '@/lib/proveedores/consultas';
import { textoDePorPagar } from '@/lib/proveedores/pantalla';
import { telefonoParaMostrar, urlDeWhatsApp } from '@/lib/proveedores/telefono';
import type { Cliente } from '@/lib/supabase/cliente';
import { TablaDePagados } from '../../gastos/Pagados';
import { EstadoDelProveedor } from '../EstadoDelProveedor';
import { ComprasDelProveedor } from './ComprasDelProveedor';
import { LoQueLeCompras } from './LoQueLeCompras';

export const metadata: Metadata = { title: 'Proveedor' };

// Todo en una tanda: cada viaje a la base suma tiempo.
async function leer(cliente: Cliente, id: string, hoy: string) {
  const anio = hoy.slice(0, 4);
  const delAnio = { desde: `${anio}-01-01`, hasta: `${anio}-12-31`, proveedorId: id, pagina: 1 };
  const [proveedor, recurrentes, deudas, totales, gastos, compras, uniones, precios, alta] =
    await Promise.all([
      proveedorPorId(cliente, id),
      recurrentesActivosDelProveedor(cliente, id),
      porPagarPorProveedor(cliente),
      totalesDelProveedor(cliente, id, hoy),
      listarGastos(cliente, delAnio),
      comprasDelProveedor(cliente, id),
      loQueLeCompras(cliente, id),
      ultimosPrecios(cliente),
      altaDe(cliente, 'proveedores', id),
    ]);
  return {
    proveedor,
    recurrentes,
    porPagar: deudas.get(id) ?? 0,
    totales,
    gastos,
    compras,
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

type Pagados = { filas: FilaDeGasto[]; total: number };

/** Lo que se le pagó este año, sin la columna Origen: acá no dice nada. */
const LoPagado = ({ gastos }: { gastos: Pagados }) => (
  <Bloque
    lleno
    titulo="Lo pagado este año"
    nota="Tocá uno para verlo en Gastos."
    icono={CheckCircle2}
    tono="bien"
    accion={<Chip tono="bien">{gastos.total}</Chip>}
  >
    <TablaDePagados sinOrigen filas={gastos.filas} vacio="Todavía no se le pagó nada este año." />
  </Bloque>
);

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
      <BotonEnlace href={`/admin/proveedores/${proveedor.id}/editar`} icono={Pencil}>
        Editar
      </BotonEnlace>
    </>
  );
}

export default async function FichaDelProveedor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const hoy = diaEnArgentina(new Date());
  const { datos } = await exigirPaginaYLeer('admin', (c) => leer(c, id, hoy));
  const { proveedor, recurrentes, porPagar, totales, gastos, compras, uniones, precios, alta } =
    datos;
  if (!proveedor) notFound();
  const avisoDeuda = proveedor.activo ? textoDePorPagar(porPagar) : null;
  const fijos = recurrentes === 1 ? '1 gasto fijo activo' : `${recurrentes} gastos fijos activos`;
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
        {proveedor.activo && recurrentes > 0 ? (
          <Aviso tono="naranja" icono={TriangleAlert}>
            Tiene {fijos}. Si lo desactivás, se siguen cargando: pausalos desde Gastos fijos si ya
            no le pagás.
          </Aviso>
        ) : null}
        {avisoDeuda ? (
          <Aviso tono="naranja" icono={Hourglass}>
            {avisoDeuda}
          </Aviso>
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
          {/* Qué le comprás, después sus compras, y lo pagado abajo (Santiago, 2026-11-24). */}
          <div className="space-y-4 md:col-span-6 xl:col-span-8">
            <LoQueLeCompras proveedorId={proveedor.id} uniones={uniones} precios={precios} />
            <Bloque
              lleno
              titulo="Compras"
              nota="Sus últimas compras. Tocá una para verla."
              icono={ShoppingCart}
              tono="naranja"
            >
              <ComprasDelProveedor compras={compras} />
            </Bloque>
          </div>
          <Contacto proveedor={proveedor} alta={alta} />
          <LoPagado gastos={gastos} />
        </Grilla>
      </div>
    </Escena>
  );
}
