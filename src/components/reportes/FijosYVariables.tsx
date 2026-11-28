import { ArrowUpRight, Repeat } from 'lucide-react';
import Link from 'next/link';
import { formatearPesos } from '@/lib/plata';
import { notaParaCubrir, textoParaCubrir, type fijosYVariables } from '@/lib/reportes/fijos';
import { BloqueDeReporte } from './Partes';

type Datos = ReturnType<typeof fijosYVariables>;

function Numero({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="min-w-0 rounded-[20px] bg-slate-50 px-5 py-4">
      <p className="text-[13px] font-medium text-slate-500">{etiqueta}</p>
      <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900">{valor}</p>
      {nota ? <p className="mt-1 text-[12px] text-slate-500">{nota}</p> : null}
    </div>
  );
}

/** Lo que cuesta abrir (los fijos), lo que crece con lo vendido (los variables) y cuánto vender. */
export function FijosYVariables({ datos, gastos }: { datos: Datos; gastos: string }) {
  const parte = datos.parteFija === null ? '' : `${datos.parteFija} % de los gastos`;
  return (
    <BloqueDeReporte
      titulo="Fijos y variables"
      nota="Fijo es lo que pagó un gasto fijo y todo lo de una categoría marcada como Gasto fijo (en Gastos, Categorías); lo demás es variable."
      icono={Repeat}
      tono="azul"
      accion={
        <Link
          href={gastos}
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          Ver en qué se gastó
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      }
    >
      <div className="grid gap-3 px-6 pb-4 md:grid-cols-3 md:px-7">
        <Numero etiqueta="Fijos" valor={formatearPesos(datos.fijosCentavos)} nota={parte} />
        <Numero etiqueta="Variables" valor={formatearPesos(datos.variablesCentavos)} />
        <Numero
          etiqueta="Hay que vender para cubrir los fijos"
          valor={textoParaCubrir(datos.paraCubrir)}
          nota={notaParaCubrir(datos.paraCubrir)}
        />
      </div>
    </BloqueDeReporte>
  );
}
