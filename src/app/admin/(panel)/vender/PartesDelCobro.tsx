'use client';

import {
  ArrowLeftRight,
  Banknote,
  CreditCard,
  Percent,
  QrCode,
  type LucideIcon,
} from 'lucide-react';
import { Entrada } from '@/components/bento/Campos';
import { Interruptor } from '@/components/bento/Interruptor';
import { nombreDeMedio } from '@/lib/caja/pantalla';
import { MEDIOS, type Medio } from '@/lib/caja/resultado';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';
import { tonoDeMedio, tonoDelTipo } from '@/lib/vender/colores';
import type { TipoParaVender } from '@/lib/vender/consultas';
import type { DescuentoEscrito } from '@/lib/vender/descuento';
import type { useEleccion } from '@/lib/vender/useMostrador';

const TITULO = 'text-[13px] font-semibold text-slate-600';
const ICONOS: Record<Medio, LucideIcon> = {
  efectivo: Banknote,
  credito: CreditCard,
  debito: CreditCard,
  qr: QrCode,
  transferencia: ArrowLeftRight,
};

type PropsDeTipo = {
  tipos: TipoParaVender[];
  elegido: string | null;
  elegir: (id: string) => void;
};

/** Dónde se vendió: cada tipo en su píldora de color (los colores de Vender). */
export function TipoDeVenta({ tipos, elegido, elegir }: PropsDeTipo) {
  return (
    <fieldset className="space-y-2.5">
      <legend className={TITULO}>Tipo de venta</legend>
      <div className="flex flex-wrap gap-2">
        {tipos.map((t, i) => {
          const tono = tonoDelTipo(t.nombre, i);
          const activo = t.id === elegido;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={activo}
              onClick={() => elegir(t.id)}
              className={cn(
                'h-11 rounded-full px-5 text-sm font-semibold transition-all active:scale-95',
                activo ? `${tono.solido} text-white shadow-md` : `${tono.suave} ${tono.texto}`,
              )}
            >
              {t.nombre}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Medios({
  elegido,
  elegir,
  menos,
}: {
  elegido: Medio | null;
  elegir: (m: Medio) => void;
  menos?: Medio | null;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {MEDIOS.filter((m) => m !== menos).map((m) => {
        const tono = tonoDeMedio(m);
        const activo = m === elegido;
        const Icono = ICONOS[m];
        return (
          <button
            key={m}
            type="button"
            aria-pressed={activo}
            onClick={() => elegir(m)}
            className={cn(
              'flex h-[72px] flex-col items-start justify-between rounded-2xl p-3 text-left text-sm font-semibold transition-all active:scale-[0.97]',
              activo ? `${tono.solido} text-white shadow-md` : `${tono.suave} ${tono.texto}`,
            )}
          >
            <Icono size={18} aria-hidden="true" />
            {nombreDeMedio(m)}
          </button>
        );
      })}
    </div>
  );
}

type PropsDeMedio = {
  eleccion: ReturnType<typeof useEleccion>;
  aviso: string | null;
  /** Cuánto va con el segundo medio, ya calculado. */
  segundo: string | null;
};

/** Cómo paga: uno o dos medios. */
export function MedioDePago({ eleccion, aviso, segundo }: PropsDeMedio) {
  const { eleccion: e } = eleccion;
  return (
    <fieldset className="space-y-3">
      <legend className={TITULO}>Cómo paga</legend>
      <Medios elegido={e.medio} elegir={eleccion.elegirMedio} />
      <Interruptor
        prendido={e.dosMedios}
        cambiar={() => eleccion.cambiar({ dosMedios: !e.dosMedios })}
        texto="Paga con dos medios"
      />
      {e.dosMedios ? (
        <div className="space-y-3 rounded-3xl bg-slate-50 p-4">
          <Entrada
            id="primer-medio"
            etiqueta="Cuánto va con el primero"
            prefijo="$"
            inputMode="decimal"
            value={e.primeroEscrito}
            onChange={(ev) => eleccion.cambiar({ primeroEscrito: ev.target.value })}
          />
          <Medios
            elegido={e.segundoMedio}
            elegir={(m) => eleccion.cambiar({ segundoMedio: m })}
            menos={e.medio}
          />
          {segundo ? (
            <p className="rounded-2xl bg-white px-4 py-3 text-[15px] font-bold text-slate-900">
              {segundo}
            </p>
          ) : null}
        </div>
      ) : null}
      {aviso ? (
        <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {aviso}
        </p>
      ) : null}
    </fieldset>
  );
}

const TIPOS_DE_DESCUENTO = [
  { tipo: 'porcentaje', texto: 'Porcentaje' },
  { tipo: 'monto', texto: 'Monto' },
  { tipo: 'total', texto: 'Total final' },
] as const;

type PropsDeDescuento = {
  abierto: boolean;
  escrito: DescuentoEscrito;
  descontadoCentavos: number;
  alternar: () => void;
  cambiar: (c: Partial<DescuentoEscrito>) => void;
};

/** Un descuento por porcentaje, por monto o escribiendo el total final; siempre con motivo. */
export function Descuento({
  abierto,
  escrito,
  descontadoCentavos,
  alternar,
  cambiar,
}: PropsDeDescuento) {
  const etiqueta =
    escrito.tipo === 'total'
      ? 'Total final'
      : escrito.tipo === 'porcentaje'
        ? 'Porcentaje de descuento'
        : 'Monto del descuento';
  return (
    <div className="space-y-3">
      <Interruptor prendido={abierto} cambiar={alternar} texto="Hacer un descuento" />
      {abierto ? (
        <div className="space-y-3 rounded-3xl bg-rose-50/70 p-4">
          <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-rose-100">
            {TIPOS_DE_DESCUENTO.map(({ tipo, texto }) => (
              <button
                key={tipo}
                type="button"
                aria-pressed={escrito.tipo === tipo}
                onClick={() => cambiar({ tipo })}
                className={cn(
                  'h-8 rounded-full px-3.5 text-[13px] font-semibold transition-all',
                  escrito.tipo === tipo ? 'bg-rose-600 text-white' : 'text-rose-700',
                )}
              >
                {texto}
              </button>
            ))}
          </div>
          <Entrada
            id="valor-del-descuento"
            etiqueta={etiqueta}
            prefijo={escrito.tipo === 'porcentaje' ? '%' : '$'}
            inputMode="decimal"
            value={escrito.valor}
            onChange={(e) => cambiar({ valor: e.target.value })}
          />
          <Entrada
            id="motivo-del-descuento"
            etiqueta="Motivo del descuento"
            maxLength={300}
            value={escrito.motivo}
            onChange={(e) => cambiar({ motivo: e.target.value })}
          />
          {descontadoCentavos > 0 ? (
            <p className="flex items-center gap-1.5 text-sm font-bold text-rose-700">
              <Percent size={14} aria-hidden="true" /> Se descuentan{' '}
              {formatearPesos(descontadoCentavos)}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
