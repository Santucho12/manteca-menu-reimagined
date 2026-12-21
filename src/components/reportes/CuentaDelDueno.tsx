import {
  ArrowUpRight,
  Banknote,
  CircleAlert,
  HandCoins,
  Receipt,
  Scale,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Aviso } from '@/components/bento/Pildoras';
import { TONOS, type Tono } from '@/components/bento/tonos';
import { formatearPesos } from '@/lib/plata';
import type { BalanceDelDueno } from '@/lib/reportes/balance';
import { notaDeLoQueDebes, textoDeLoQueQuedo, type Tramo } from '@/lib/reportes/cuentaDelDueno';
import { enlaceDeReporte, type PeriodosDelReporte } from '@/lib/reportes/periodos';
import { cn } from '@/lib/utils';
import { BloqueDeReporte } from './Partes';

// Balance como lo ve el dueño (Santiago, 2026-11-29, pedido 163).

type Cuenta = BalanceDelDueno['cuenta'];
type PropsDeRenglon = { icono: LucideIcon; tono: Tono; texto: string; nota: string; valor: string };

/** Un renglón de la cuenta: vendiste o gastaste, con su nota y su monto. */
function Renglon({ icono: Icono, tono, texto, nota, valor }: PropsDeRenglon) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-3.5">
      <span className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full',
            TONOS[tono].suave,
            TONOS[tono].texto,
          )}
        >
          <Icono size={16} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold text-slate-900">{texto}</span>
          <span className="block text-[12px] text-slate-500">{nota}</span>
        </span>
      </span>
      <span className="font-display text-xl font-bold tabular-nums text-slate-900">{valor}</span>
    </div>
  );
}

/** Lo que quedó, grande: azul si quedó, rojo si se perdió; y de cada $100 vendidos, cuánto. */
function TeQuedo({ cuenta }: { cuenta: Cuenta }) {
  const valor = cuenta.teQuedoCentavos;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pt-5">
      <div>
        <p className="text-[15px] font-semibold text-slate-900">Te quedó</p>
        <p className="mt-0.5 text-[13px] text-slate-500">{textoDeLoQueQuedo(cuenta.deCada100)}</p>
      </div>
      <p
        className={cn(
          'font-display text-[40px] font-bold leading-none tracking-tight tabular-nums',
          valor !== null && valor < 0 ? 'text-rose-600' : 'text-blue-700',
        )}
      >
        {valor === null ? 'Sin calcular' : formatearPesos(valor)}
      </p>
    </div>
  );
}

/** Una barra con cada categoría de gasto y lo que quedó, comparados con lo vendido. */
function EnQueSeFue({ tramos }: { tramos: Tramo[] }) {
  if (tramos.length === 0) return null;
  return (
    <div className="mt-6 space-y-3">
      <p className="text-[13px] font-semibold text-slate-700">
        En qué se fue cada $100 que vendiste
      </p>
      <div
        className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100"
        aria-hidden="true"
      >
        {tramos.map((t) => (
          <span
            key={t.clave}
            className="h-full"
            style={{ width: `${t.ancho}%`, background: t.color }}
          />
        ))}
      </div>
      <ul
        aria-label="En qué se fue cada $100"
        className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-3"
      >
        {tramos.map((t) => (
          <li key={t.clave} className="flex items-center gap-2 text-[13px]">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-[3px]"
              style={{ background: t.color }}
            />
            <span className="min-w-0 flex-1 truncate text-slate-600">{t.nombre}</span>
            <span className="font-semibold tabular-nums text-slate-900">
              {formatearPesos(t.deCada100)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Vendiste − gastaste = te quedó, con en qué se fue cada $100. */
export function LaCuenta({ cuenta, tramos }: { cuenta: Cuenta; tramos: Tramo[] }) {
  return (
    <BloqueDeReporte
      titulo="La cuenta"
      nota="Lo que vendiste menos lo que gastaste en el período."
      icono={Scale}
      tono="azul"
      ancho="dosTercios"
    >
      <div className="px-6 pb-6 md:px-7">
        <Renglon
          icono={TrendingUp}
          tono="bien"
          texto="Vendiste"
          nota={`En efectivo ${formatearPesos(cuenta.efectivoCentavos)}`}
          valor={formatearPesos(cuenta.vendidoCentavos)}
        />
        <Renglon
          icono={TrendingDown}
          tono="mal"
          texto="Gastaste"
          nota="Lo que pagaste en el período"
          valor={formatearPesos(cuenta.gastadoCentavos)}
        />
        <TeQuedo cuenta={cuenta} />
        <EnQueSeFue tramos={tramos} />
      </div>
    </BloqueDeReporte>
  );
}

type PropsDeDato = PropsDeRenglon & { href: string };

/** Un dato de Además: se toca y lleva a donde se ve entero. */
function Dato({ icono: Icono, tono, texto, nota, valor, href }: PropsDeDato) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between gap-3 rounded-[20px] bg-slate-50 px-4 py-3.5 transition-colors hover:bg-slate-100"
    >
      <span className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full bg-white',
            TONOS[tono].texto,
          )}
        >
          <Icono size={16} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block text-[14px] font-semibold text-slate-900">{texto}</span>
          <span className="block text-[12px] text-slate-500">{nota}</span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 font-display text-lg font-bold tabular-nums text-slate-900">
        {valor}
        <ArrowUpRight
          size={14}
          aria-hidden="true"
          className="text-slate-300 group-hover:text-slate-500"
        />
      </span>
    </Link>
  );
}

type PropsDeAdemas = { ademas: BalanceDelDueno['ademas']; periodos: PeriodosDelReporte };

/** Lo que no se resta de lo que quedó: lo retirado, lo que se debe y lo que faltó en la caja. */
export function Ademas({ ademas, periodos }: PropsDeAdemas) {
  const caja = enlaceDeReporte('/admin/reportes/caja', { actual: periodos.actual });
  return (
    <BloqueDeReporte
      titulo="Además"
      nota="No se restan de lo que te quedó."
      icono={Receipt}
      tono="violeta"
      ancho="tercio"
    >
      <div className="space-y-2.5 px-6 pb-6 md:px-7">
        <Dato
          icono={Banknote}
          tono="violeta"
          texto="Retiraste de la caja"
          nota="Salió del cajón: no es un gasto"
          valor={formatearPesos(ademas.retiradoCentavos)}
          href={caja}
        />
        <Dato
          icono={Wallet}
          tono="naranja"
          texto="Todavía debés"
          nota={notaDeLoQueDebes(ademas.debes)}
          valor={formatearPesos(ademas.debes.totalCentavos)}
          href="/admin/gastos"
        />
        <Dato
          icono={HandCoins}
          tono="mal"
          texto="Faltó en la caja"
          nota={`Sobró ${formatearPesos(ademas.sobranteCentavos)}`}
          valor={formatearPesos(ademas.faltanteCentavos)}
          href={caja}
        />
      </div>
    </BloqueDeReporte>
  );
}

type PropsDeAvisos = { avisos: BalanceDelDueno['avisos']; periodos: PeriodosDelReporte };

/** Lo que falta revisar para que los números sean reales; si no falta nada, no aparece. */
export function AvisosDeConfianza({ avisos, periodos }: PropsDeAvisos) {
  if (avisos.length === 0) return null;
  // A Control de cierres, que es donde se cargan: el reporte de Caja solo los cuenta.
  const { desde, hasta } = periodos.actual;
  const cierres = `/admin/caja/control?estado=pendiente&desde=${desde}&hasta=${hasta}`;
  return (
    <Aviso tono="naranja" icono={CircleAlert}>
      <span className="block font-semibold">Para que los números sean reales, revisá:</span>
      <ul className="mt-1 space-y-0.5">
        {avisos.map((a) => (
          <li key={a.texto}>
            <Link
              href={a.donde === 'cierres' ? cierres : '/admin/gastos'}
              className="hover:underline"
            >
              {a.texto}
            </Link>
          </li>
        ))}
      </ul>
    </Aviso>
  );
}
