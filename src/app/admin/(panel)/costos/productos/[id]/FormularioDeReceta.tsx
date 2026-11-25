'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, CheckCircle2, Plus, Search, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useFieldArray, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio, Lista } from '@/components/bento/Campos';
import { Costado } from '@/components/bento/Costado';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { buscarInsumos } from '@/lib/costos/buscarInsumos';
import type { InsumoParaReceta } from '@/lib/costos/consultas';
import { esquemaReceta, type DatosDeReceta } from '@/lib/costos/esquemas';
import { useGuardarConAviso } from '@/lib/costos/useGuardarConAviso';
import { guardarRecetaDesdeElPanel } from '../../acciones';

type Formulario = UseFormReturn<DatosDeReceta>;
type Props = {
  inicial: DatosDeReceta;
  insumos: InsumoParaReceta[];
  desactivados: string[];
  /** Qué receta se edita: la del producto o la propia de una presentación. */
  cual: string;
  /** Si rinde unidades o gramos: lo que se vende por peso usa el costo de un gramo. */
  ayudaDelRinde: string;
  /** Al costado: lo que cuesta y deja hoy. */
  vista: ReactNode;
};

const opcionesDe = (insumos: InsumoParaReceta[]) => [
  { valor: '', texto: 'Elegí un insumo' },
  ...insumos.map((i) => ({ valor: i.id, texto: `${i.nombre} (${i.unidad})` })),
];

type PropsDeRenglon = {
  formulario: Formulario;
  indice: number;
  insumos: InsumoParaReceta[];
  quitar: () => void;
  desactivado: boolean;
};

function Renglon({ formulario, indice, insumos, quitar, desactivado }: PropsDeRenglon) {
  const errores = formulario.formState.errors.renglones?.[indice];
  return (
    <li className="space-y-2 rounded-[22px] bg-slate-50 p-4">
      <div className="grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_10rem_auto]">
        <Lista
          id={`insumo-${indice}`}
          etiqueta={`Insumo ${indice + 1}`}
          opciones={opcionesDe(insumos)}
          className="bg-white"
          error={errores?.insumoId?.message}
          {...formulario.register(`renglones.${indice}.insumoId`)}
        />
        <Entrada
          id={`cantidad-${indice}`}
          etiqueta="Cantidad"
          inputMode="decimal"
          className="bg-white"
          error={errores?.cantidad?.message}
          {...formulario.register(`renglones.${indice}.cantidad`)}
        />
        <button
          type="button"
          onClick={quitar}
          aria-label={`Quitar insumo ${indice + 1}`}
          title="Quitar"
          className="grid size-10 place-items-center self-end rounded-full text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 md:mb-1"
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
      {desactivado ? (
        <p className="text-xs font-medium text-orange-700">
          Desactivado en Materia prima: la receta lo sigue usando.
        </p>
      ) : null}
    </li>
  );
}

/** Los insumos de la receta con su cantidad, buscando por nombre. */
function Insumos({
  formulario,
  insumos,
  desactivados,
}: {
  formulario: Formulario;
  insumos: InsumoParaReceta[];
  desactivados: string[];
}) {
  const renglones = useFieldArray({ control: formulario.control, name: 'renglones' });
  const [busqueda, setBusqueda] = useState('');
  const elegidos = (useWatch({ control: formulario.control, name: 'renglones' }) ?? []).map(
    (r) => r.insumoId,
  );
  const ofrecidos = buscarInsumos(insumos, busqueda, elegidos);
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-[38px] text-slate-400"
        />
        <Entrada
          id="buscar-insumo"
          etiqueta="Buscar insumo"
          className="pl-10"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>
      <ul className="space-y-3">
        {renglones.fields.map((campo, indice) => (
          <Renglon
            key={campo.id}
            formulario={formulario}
            indice={indice}
            insumos={ofrecidos}
            quitar={() => renglones.remove(indice)}
            desactivado={desactivados.includes(elegidos[indice] ?? '')}
          />
        ))}
      </ul>
      <ErrorDeEnvio mensaje={formulario.formState.errors.renglones?.message ?? null} />
      <Boton
        tamano="chico"
        icono={Plus}
        onClick={() => renglones.append({ insumoId: '', cantidad: '' })}
      >
        Agregar insumo
      </Boton>
    </div>
  );
}

/** La receta: cuánto rinde, el desperdicio y los insumos con su cantidad. */
export function FormularioDeReceta({
  inicial,
  insumos,
  desactivados,
  cual,
  ayudaDelRinde,
  vista,
}: Props) {
  const formulario = useForm<DatosDeReceta>({
    resolver: zodResolver(esquemaReceta),
    defaultValues: inicial,
  });
  const guardado = useGuardarConAviso(guardarRecetaDesdeElPanel, 'Guardamos la receta.');
  const errores = formulario.formState.errors;
  return (
    <form
      onSubmit={formulario.handleSubmit(guardado.enviar)}
      noValidate
      className={CLASES_DE_GRILLA}
    >
      <Bloque
        ancho="dosTercios"
        titulo={cual}
        nota="Cuánto rinde, lo que se pierde y qué lleva."
        icono={BookOpen}
        tono="violeta"
      >
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Entrada
              id="rinde"
              etiqueta="Rinde"
              inputMode="decimal"
              ayuda={ayudaDelRinde}
              error={errores.rinde?.message}
              {...formulario.register('rinde')}
            />
            <Entrada
              id="desperdicio"
              etiqueta="Desperdicio (%)"
              inputMode="decimal"
              ayuda="De 0 a 50."
              error={errores.desperdicio?.message}
              {...formulario.register('desperdicio')}
            />
          </div>
          <Insumos formulario={formulario} insumos={insumos} desactivados={desactivados} />
        </div>
      </Bloque>
      <Costado
        titulo="Lo que cuesta y deja"
        icono={BookOpen}
        tono="violeta"
        vista={vista}
        mensaje={guardado.error}
        enviando={guardado.enviando}
        texto="Guardar receta"
        cancelar="/admin/costos"
        pie={
          guardado.listo ? (
            <p
              role="status"
              className="flex items-center justify-center gap-1.5 text-[13px] font-semibold text-emerald-700"
            >
              <CheckCircle2 size={15} aria-hidden="true" /> {guardado.listo}
            </p>
          ) : null
        }
      />
    </form>
  );
}
