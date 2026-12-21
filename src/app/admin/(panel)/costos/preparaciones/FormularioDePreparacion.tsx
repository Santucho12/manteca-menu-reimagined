'use client';

import { opcionesDeInsumos } from '@/lib/costos/opcionesDeInsumos';
import { zodResolver } from '@hookform/resolvers/zod';
import { CookingPot, Package, Plus, Save, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useFieldArray, useForm, type UseFormReturn } from 'react-hook-form';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio, Lista } from '@/components/bento/Campos';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import type { InsumoParaReceta } from '@/lib/costos/consultas';
import { esquemaPreparacion, type DatosDePreparacion } from '@/lib/costos/esquemas';
import { errorDeLaLista } from '@/lib/formularios/errorDeLaLista';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { guardarPreparacionDesdeElPanel } from '../acciones';

type Formulario = UseFormReturn<DatosDePreparacion>;

const UNIDADES = [
  { valor: 'g', texto: 'Gramos' },
  { valor: 'ml', texto: 'Mililitros' },
  { valor: 'unidad', texto: 'Unidades' },
];

/** Nombre, en qué se mide y cuánto rinde. */
function Datos({ formulario }: { formulario: Formulario }) {
  const errores = formulario.formState.errors;
  return (
    <Bloque titulo="La preparación" icono={CookingPot} tono="violeta">
      <div className="grid gap-4 md:grid-cols-3">
        <Entrada
          id="nombre"
          etiqueta="Nombre"
          error={errores.nombre?.message}
          {...formulario.register('nombre')}
        />
        <Lista
          id="unidad"
          etiqueta="Se mide en"
          opciones={UNIDADES}
          error={errores.unidad?.message}
          {...formulario.register('unidad')}
        />
        <Entrada
          id="rinde"
          etiqueta="Rinde"
          inputMode="decimal"
          ayuda="Cuánto sale, en esa medida: 1000 g de crema."
          error={errores.rinde?.message}
          {...formulario.register('rinde')}
        />
      </div>
    </Bloque>
  );
}

type PropsDeInsumos = { formulario: Formulario; insumos: InsumoParaReceta[] };

/** Lo que lleva: insumos de Materia prima u otras preparaciones, con su cantidad. */
function Insumos({ formulario, insumos }: PropsDeInsumos) {
  const renglones = useFieldArray({ control: formulario.control, name: 'renglones' });
  const errores = formulario.formState.errors.renglones;
  const opciones = opcionesDeInsumos(insumos);
  return (
    <Bloque titulo="Lo que lleva" icono={Package} tono="naranja">
      <ul className="space-y-3">
        {renglones.fields.map((campo, indice) => (
          <li
            key={campo.id}
            className="grid items-start gap-3 rounded-2xl bg-secondary/40 p-4 md:grid-cols-[minmax(0,1fr)_10rem_auto]"
          >
            <Lista
              id={`insumo-${indice}`}
              etiqueta={`Insumo ${indice + 1}`}
              className="bg-white"
              opciones={opciones}
              error={errores?.[indice]?.insumoId?.message}
              {...formulario.register(`renglones.${indice}.insumoId`)}
            />
            <Entrada
              id={`cantidad-${indice}`}
              etiqueta="Cantidad"
              className="bg-white"
              inputMode="decimal"
              error={errores?.[indice]?.cantidad?.message}
              {...formulario.register(`renglones.${indice}.cantidad`)}
            />
            <button
              type="button"
              onClick={() => renglones.remove(indice)}
              aria-label={`Quitar insumo ${indice + 1}`}
              className="grid size-11 place-items-center self-end rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <ErrorDeEnvio mensaje={errorDeLaLista(errores)} />
      <Boton
        estilo="oscuro"
        tamano="chico"
        icono={Plus}
        className="mt-4"
        onClick={() => renglones.append({ insumoId: '', cantidad: '' }, { shouldFocus: true })}
      >
        Agregar insumo
      </Boton>
    </Bloque>
  );
}

type Props = { inicial: DatosDePreparacion; insumos: InsumoParaReceta[] };

/** Una preparación: lo que rinde y lo que lleva (pedido 221). */
export function FormularioDePreparacion({ inicial, insumos }: Props) {
  const router = useRouter();
  const formulario = useForm<DatosDePreparacion>({
    resolver: zodResolver(esquemaPreparacion),
    defaultValues: inicial,
  });
  const guardado = useGuardar(guardarPreparacionDesdeElPanel, () => {
    toast.success('Guardamos la preparación.');
    router.push('/admin/costos/preparaciones');
  });
  return (
    <form onSubmit={formulario.handleSubmit(guardado.enviar)} noValidate>
      <Grilla>
        <Datos formulario={formulario} />
        <Insumos formulario={formulario} insumos={insumos} />
        <div className="space-y-3 md:col-span-full">
          <ErrorDeEnvio mensaje={guardado.mensaje} />
          <Boton type="submit" estilo="principal" icono={Save} disabled={guardado.enviando}>
            {guardado.enviando ? 'Guardando...' : 'Guardar preparación'}
          </Boton>
        </div>
      </Grilla>
    </form>
  );
}
