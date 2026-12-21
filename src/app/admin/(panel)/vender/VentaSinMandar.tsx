'use client';

import { Pencil, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { fechaYHora } from '@/lib/auditoria/textos';
import { formatearPesos } from '@/lib/plata';
import { esDeOtraPersona, type Persona, type VentaEnCola } from '@/lib/vender/cola';
import { DescartarVenta } from './DescartarVenta';

type Corregible = {
  venta: VentaEnCola;
  ocupada: boolean;
  corregir?: ((venta: VentaEnCola) => void) | undefined;
};
type Props = Corregible & { quien: Persona; mandar: () => void };

function Corregir({ venta, ocupada, corregir }: Corregible) {
  if (!venta.borrador) return null;
  if (!corregir)
    return (
      <BotonEnlace href="/admin/vender" tamano="chico" icono={Pencil}>
        Corregirla en Vender
      </BotonEnlace>
    );
  return (
    <Boton tamano="chico" icono={Pencil} disabled={ocupada} onClick={() => corregir(venta)}>
      {ocupada ? 'Terminá la cuenta para corregirla' : 'Corregir'}
    </Boton>
  );
}

const Mandar = ({ mandar }: { mandar: () => void }) => (
  <Boton tamano="chico" icono={Send} onClick={mandar}>
    Mandarla a mi nombre
  </Boton>
);

function porQueNoVaSola(venta: VentaEnCola, quien: Persona): string | null {
  if (venta.rechazo) return venta.rechazo;
  if (!esDeOtraPersona(venta, quien.id)) return null;
  return `La cobró ${venta.cobradaPor!.nombre}: no se manda sola.`;
}

/** Una venta sin mandar: cuándo, cuánto y qué llevaba; si no va sola, por qué y qué se puede hacer. */
export function VentaSinMandar({ venta, quien, mandar, ...correccion }: Props) {
  const [descartando, setDescartando] = useState(false);
  const porQue = porQueNoVaSola(venta, quien);
  return (
    <li className="rounded-2xl bg-white px-4 py-3 text-slate-900">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-[13px] text-slate-500">
          {venta.cobradaEn ? fechaYHora(venta.cobradaEn) : 'Cobrada en este equipo'}
        </span>
        <strong className="font-display text-base tabular-nums">
          {formatearPesos(venta.totalCentavos)}
        </strong>
      </p>
      {venta.detalle ? <p className="text-[13px] wrap-break-word">{venta.detalle}</p> : null}
      {porQue ? <p className="mt-1 text-[13px] font-semibold text-rose-700">{porQue}</p> : null}
      {porQue && descartando ? (
        <DescartarVenta venta={venta} cerrar={() => setDescartando(false)} />
      ) : null}
      {porQue && !descartando ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {venta.rechazo ? <Corregir venta={venta} {...correccion} /> : <Mandar mandar={mandar} />}
          <Boton
            estilo="cancelar"
            tamano="chico"
            icono={Trash2}
            onClick={() => setDescartando(true)}
          >
            Descartar
          </Boton>
        </div>
      ) : null}
    </li>
  );
}
