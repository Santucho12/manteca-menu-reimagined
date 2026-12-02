'use client';

import { CheckCircle2, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { Ventana } from '@/components/bento/Ventana';
import { formatearPesos } from '@/lib/plata';
import { textoDelSegundo, type EstadoDelCobro } from '@/lib/vender/cobro';
import type { TipoParaVender } from '@/lib/vender/consultas';
import type { useDescuento, useEleccion, useMotivoDelPrecio } from '@/lib/vender/useMostrador';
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
  descontado: number;
  totalCentavos: number;
  enviando: boolean;
  mensaje: string | null;
  confirmar: () => void;
  /** Para editar una venta: el motivo, el título y el texto del botón (pedido 102). */
  extra?: ReactNode;
  extraListo?: boolean;
  titulo?: string;
  boton?: string;
};

/** Cobrar: dónde se vendió, cómo paga, el descuento si hay, y confirmar con el total a la vista. */
export function Cobro(props: Props) {
  const { precio, cobro } = props;
  const listo =
    Boolean(cobro.pagos) && precio.listo && (props.extraListo ?? true) && !props.enviando;
  return (
    <Ventana
      abierta={props.abierta}
      cerrar={props.cerrar}
      titulo={props.titulo ?? 'Cobrar'}
      icono={Wallet}
      tono="bien"
      ancha
    >
      <div className="space-y-7 [&_input]:scroll-mb-32">
        <TipoDeVenta tipos={props.tipos} elegido={props.tipo} elegir={props.elegirTipo} />
        <MedioDePago
          eleccion={props.eleccion}
          aviso={cobro.aviso}
          segundo={textoDelSegundo(cobro.pagos)}
        />
        <Descuento {...props.descuento} descontado={props.descontado} />
        {precio.aMano ? (
          <Entrada
            id="motivo-del-precio"
            etiqueta="Motivo del precio cambiado"
            placeholder="Ej: promo, precio de Pedidos Ya"
            value={precio.motivo}
            onChange={(e) => precio.setMotivo(e.target.value)}
          />
        ) : null}
        {props.extra}
        <ErrorDeEnvio mensaje={props.mensaje} />
        <div className="sticky bottom-0 -mx-6 -mb-6 flex items-center justify-between gap-4 rounded-b-[32px] bg-white/95 px-6 py-5 backdrop-blur sm:-mx-8 sm:-mb-8 sm:px-8">
          <div>
            <p className="text-[13px] text-slate-500">A cobrar</p>
            <p className="font-display text-[34px] font-bold leading-none tracking-tight tabular-nums">
              {formatearPesos(props.totalCentavos)}
            </p>
          </div>
          <Boton
            estilo="principal"
            tamano="grande"
            icono={CheckCircle2}
            disabled={!listo}
            onClick={props.confirmar}
          >
            {props.enviando ? 'Guardando...' : (props.boton ?? 'Confirmar cobro')}
          </Boton>
        </div>
      </div>
    </Ventana>
  );
}
