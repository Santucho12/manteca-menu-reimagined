import type { Metadata } from 'next';
import {
  ClipboardList,
  MessageCircle,
  Package,
  PackageCheck,
  ReceiptText,
  ShoppingCart,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Anular } from '@/components/bento/Anular';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Ficha, Fila, Filas, Monto } from '@/components/bento/Filas';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Aviso, Chip, Dato, Datos, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { altaDe } from '@/lib/auditoria/consultas';
import { compraPorId, type Compra } from '@/lib/compras/consultas';
import {
  cantidadDelRenglon,
  enlaceDelPedido,
  estadoDeCompra,
  pagoDeCompra,
  textoDelPedido,
} from '@/lib/compras/pantalla';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import { anularCompraDesdeElPanel } from '../acciones';
import { TONOS_DE_COMPRA } from '../TablaDeCompras';

export const metadata: Metadata = { title: 'Compra' };

const ENLACE =
  'font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900';

/** Un pedido se recibe o se manda por WhatsApp; una compra recibida ya no tiene acciones. */
function Acciones({ compra }: { compra: Compra }) {
  if (compra.anulado || compra.estado !== 'pedida') return null;
  const texto = textoDelPedido(
    compra.renglonesDeLaCompra.map((r) => ({
      insumo: r.insumo,
      comoSeCompra: r.comoSeCompra,
      cantidad: r.cantidadPedida ?? r.cantidad,
    })),
  );
  const whatsapp = enlaceDelPedido(compra.telefono, texto);
  return (
    <>
      {whatsapp ? (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200 transition-all hover:bg-emerald-50"
        >
          <MessageCircle size={17} aria-hidden="true" /> Mandar por WhatsApp
        </a>
      ) : null}
      <BotonEnlace
        href={`/admin/compras/nueva?pedido=${compra.id}`}
        estilo="principal"
        icono={PackageCheck}
      >
        Recibir
      </BotonEnlace>
    </>
  );
}

/** Lo que se pidió o llegó, renglón por renglón, con su precio. */
function Renglones({ compra }: { compra: Compra }) {
  const pedida = compra.estado === 'pedida';
  return (
    <Bloque
      lleno
      ancho="dosTercios"
      titulo={pedida ? 'Lo pedido' : 'Lo que llegó'}
      icono={Package}
      tono="naranja"
      accion={<Chip tono="naranja">{compra.renglonesDeLaCompra.length}</Chip>}
    >
      <Filas etiqueta="Artículos">
        {compra.renglonesDeLaCompra.map((r) => (
          <Fila
            key={r.formaId}
            apagada={!pedida && r.cantidad === 0}
            ficha={<Ficha icono={Package} tono="naranja" />}
            titulo={r.insumo}
            detalle={`${cantidadDelRenglon(r, compra.estado)} × ${r.comoSeCompra}`}
            derecha={
              pedida || r.cantidad === 0 ? undefined : (
                <Monto
                  valor={formatearPesos(r.subtotalCentavos)}
                  nota={`${formatearPesos(r.precioCentavos)} c/u`}
                />
              )
            }
          />
        ))}
      </Filas>
    </Bloque>
  );
}

type Alta = { persona: string; fecha: string } | null;

function DatosDeLaCompra({ compra, alta }: { compra: Compra; alta: Alta }) {
  const estado = estadoDeCompra(compra);
  return (
    <Bloque ancho="tercio" titulo="Datos" icono={ClipboardList} tono="apagado">
      <Datos>
        <Dato titulo="Estado">
          <Chip tono={TONOS_DE_COMPRA[estado]}>{estado}</Chip>
        </Dato>
        <Dato titulo="Llegó">{compra.fecha ? fechaParaMostrar(compra.fecha) : 'Sin recibir'}</Dato>
        <Dato titulo="Factura">{compra.factura || '—'}</Dato>
        <Dato titulo="Otros cargos">{formatearPesos(compra.otrosCargosCentavos)}</Dato>
        <Dato titulo="Pago">
          {pagoDeCompra({ gasto: compra.pagada, vencimiento: compra.vencimiento })}
        </Dato>
      </Datos>
      <div className="mt-4 space-y-2 text-sm">
        {compra.gastoId ? (
          <Link href={`/admin/gastos/${compra.gastoId}`} className={ENLACE}>
            Ver el gasto de esta compra
          </Link>
        ) : null}
        {compra.vencimiento && !compra.anulado ? (
          <p>
            <Link href="/admin/gastos" className={ENLACE}>
              Ver lo por pagar en Gastos
            </Link>
          </p>
        ) : null}
      </div>
      <div className="mt-5 space-y-2">
        {compra.anulado ? null : (
          <Anular
            id={compra.id}
            anular={anularCompraDesdeElPanel}
            titulo="Anular la compra"
            aviso="Compra anulada"
          />
        )}
        {alta ? (
          <p className="text-center text-xs text-slate-400">
            Cargada por {alta.persona} el {alta.fecha}
          </p>
        ) : null}
      </div>
    </Bloque>
  );
}

export default async function DetalleDeCompra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([compraPorId(c, id), altaDe(c, 'compras', id)]),
  );
  const [compra, alta] = datos;
  if (!compra) notFound();
  const pedida = compra.estado === 'pedida';
  return (
    <Escena
      titulo={`${pedida ? 'Pedido' : 'Compra'} a ${compra.proveedor}`}
      subtitulo={
        pedida
          ? 'Lo que le pediste. Cuando llegue, tocá Recibir.'
          : 'Lo que llegó, a qué precio y cómo se pagó.'
      }
      icono={ShoppingCart}
      arriba={<Volver href="/admin/compras">Compras</Volver>}
      acciones={<Acciones compra={compra} />}
      ayuda="compras"
    >
      <div className="space-y-4">
        {compra.motivoAnulacion ? (
          <Aviso tono="mal" icono={ReceiptText}>
            Anulada. Motivo: {compra.motivoAnulacion}
          </Aviso>
        ) : null}
        <Grilla>
          <Cifra
            grande
            ancho="mitad"
            etiqueta="Total"
            valor={formatearPesos(compra.total_centavos)}
            nota={pedida ? 'Se completa al recibirla' : 'Con otros cargos'}
            icono={Wallet}
            tono={compra.anulado ? 'apagado' : 'bien'}
          />
          <Cifra
            etiqueta="Artículos"
            valor={String(compra.renglonesDeLaCompra.length)}
            nota="Distintos"
            icono={Package}
            tono="naranja"
          />
          <Cifra
            etiqueta="Llegó"
            valor={compra.fecha ? fechaParaMostrar(compra.fecha).slice(0, 5) : '—'}
            nota={compra.fecha ? compra.fecha.slice(0, 4) : 'Sin recibir'}
            icono={PackageCheck}
            tono="violeta"
          />
          <Renglones compra={compra} />
          <DatosDeLaCompra compra={compra} alta={alta} />
        </Grilla>
      </div>
    </Escena>
  );
}
