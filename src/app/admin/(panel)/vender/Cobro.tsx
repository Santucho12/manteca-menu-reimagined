'use client';

import { CheckCircle2, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { Ventana } from '@/components/bento/Ventana';
import { formatearPesos } from '@/lib/plata';
import { loQueFalta, textoDelSegundo, type EstadoDelCobro } from '@/lib/vender/cobro';
import type { TipoParaVender } from '@/lib/vender/consultas';
import type { useDescuento, useEleccion, useMotivoDelPrecio } from '@/lib/vender/useMostrador';
import { LoQueSalio } from './LoQueSalio';
import { Descuento, MedioDePago, TipoDeVenta } from './PartesDelCobro';

type Props = {
  abierta: boolean;
  cerrar: () => void;
  tipos: TipoParaVender[];
  tipo: string | null;
  elegirTipo: (id: string) => void;
  eleccion: ReturnType<typeof useEleccion>;
  descuento: ReturnType<typeof useDescuento>;
  precio: ReturnType<typeof useMotivoDelPrecio>;
  cobro: EstadoDelCobro;
  totalCentavos: number;
  enviando: boolean;
  mensaje: string | null;
  confirmar: () => void;
  /** Para editar una venta: el motivo, el título y el texto del botón (pedido 102). */
  extra?: ReactNode;
  extraFalta?: string | null;
  /** Lo que salió de la cuenta porque ya no se vende. */
  salieron: string[];
  titulo?: string;
  boton?: string;
};

/** Al pie y siempre a la vista: por qué no se guardó o qué falta, el total y el botón (pedido 239). */
function Pie(props: Props & { falta: string | null }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-6 -mb-6 space-y-3 rounded-b-[32px] bg-white/95 px-6 py-5 backdrop-blur sm:-mx-8 sm:-mb-8 sm:px-8">
      <LoQueSalio nombres={props.salieron} />
      <ErrorDeEnvio mensaje={props.mensaje} />
      {/* En el celular, el total arriba y el botón abajo, a lo ancho: juntos no entran (pedido 246). */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="text-[13px] text-slate-500">A cobrar</p>
          <p className="font-display text-[34px] font-bold leading-none tracking-tight tabular-nums">
            {formatearPesos(props.totalCentavos)}
          </p>
        </div>
        <Boton
          estilo="principal"
          tamano="grande"
          icono={CheckCircle2}
          className="w-full sm:w-auto"
          disabled={Boolean(props.falta) || props.enviando}
          aria-describedby="falta-para-cobrar"
          onClick={props.confirmar}
        >
          {props.enviando ? 'Guardando...' : (props.boton ?? 'Confirmar cobro')}
        </Boton>
      </div>
      <p
        id="falta-para-cobrar"
        role="status"
        className="text-[13px] font-semibold text-amber-700 empty:hidden"
      >
        {props.falta}
      </p>
    </div>
  );
}

/** Cobrar: dónde se vendió, cómo paga, el descuento si hay, y confirmar con el total a la vista. */
export function Cobro(props: Props) {
  const { precio, cobro } = props;
  const falta = loQueFalta([
    cobro.falta,
    props.descuento.falta,
    precio.falta,
    props.extraFalta ?? null,
  ]);
  return (
    <Ventana
      abierta={props.abierta}
      cerrar={props.cerrar}
      titulo={props.titulo ?? 'Cobrar'}
      icono={Wallet}
      tono="bien"
      ancha
    >
      <div className="space-y-7 [&_input]:scroll-mb-44 [&_textarea]:scroll-mb-44">
        <TipoDeVenta tipos={props.tipos} elegido={props.tipo} elegir={props.elegirTipo} />
        <MedioDePago
          eleccion={props.eleccion}
          aviso={cobro.aviso}
          segundo={textoDelSegundo(cobro.pagos)}
        />
        <Descuento {...props.descuento} />
        {precio.aMano ? (
          <Entrada
            id="motivo-del-precio"
            etiqueta="Motivo del precio cambiado"
            placeholder="Ej: promo, precio de Pedidos Ya"
            maxLength={300}
            value={precio.motivo}
            onChange={(e) => precio.setMotivo(e.target.value)}
          />
        ) : null}
        {props.extra}
        <Pie {...props} falta={falta} />
      </div>
    </Ventana>
  );
}
