'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Info, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useFieldArray, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { conRespuesta } from '@/lib/formularios/conRespuesta';
import { useUnaVez } from '@/lib/formularios/useUnaVez';
import type { UnidadDeUso } from '@/lib/materia-prima/costo';
import { esquemaFormasNuevas, type DatosDeFormasNuevas } from '@/lib/materia-prima/esquemas';
import { equivalenciaDelContenido, etiquetaDelContenido } from '@/lib/materia-prima/pantalla';
import { presentacionParecida } from '@/lib/materia-prima/presentaciones';
import { crearFormasDesdeElPanel } from './acciones';

type Insumo = { id: string; nombre: string; unidad: UnidadDeUso };
type Props = { insumo: Insumo; existentes: string[] };
/** A dónde vuelve al guardar o cancelar: la ficha, o Editar si se vino de ahí. */
type PropsDelFormulario = Props & { volver: string };
type PropsDeFila = {
  formulario: UseFormReturn<DatosDeFormasNuevas>;
  indice: number;
  unidad: UnidadDeUso;
  existentes: string[];
  quitar?: () => void;
};

const VACIA = { comoSeCompra: '', contenido: '' };

/** Una forma de la tanda; si el insumo ya tiene una casi igual, lo avisa sin frenar. */
function FilaDeForma({ formulario, indice, unidad, existentes, quitar }: PropsDeFila) {
  const errores = formulario.formState.errors.formas?.[indice];
  const [nombre, contenido] = useWatch({
    control: formulario.control,
    name: [`formas.${indice}.comoSeCompra`, `formas.${indice}.contenido`],
  });
  const parecida = presentacionParecida(nombre ?? '', existentes);
  return (
    <li className="space-y-2 rounded-[22px] bg-slate-50 p-4">
      <div className="grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_10rem_auto]">
        <Entrada
          id={`como-se-compra-${indice}`}
          etiqueta="Cómo se compra"
          placeholder="Ej.: Bolsa de 25 kg"
          className="bg-white"
          error={errores?.comoSeCompra?.message}
          {...formulario.register(`formas.${indice}.comoSeCompra`)}
        />
        <Entrada
          id={`contenido-${indice}`}
          etiqueta={etiquetaDelContenido(unidad)}
          inputMode="decimal"
          className="bg-white"
          ayuda={equivalenciaDelContenido(contenido ?? '', unidad)}
          error={errores?.contenido?.message}
          {...formulario.register(`formas.${indice}.contenido`)}
        />
        {quitar ? (
          <button
            type="button"
            onClick={quitar}
            aria-label={`Quitar forma de compra ${indice + 1}`}
            title="Quitar"
            className="grid size-10 place-items-center self-end rounded-full text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 md:mb-1"
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {parecida ? (
        <p role="status" className="flex items-center gap-1.5 text-[13px] text-amber-700">
          <Info size={14} aria-hidden="true" /> Ya tiene «{parecida}»: fijate que no sea la misma.
        </p>
      ) : null}
    </li>
  );
}

function Formas({
  formulario,
  insumo,
  existentes,
}: Props & { formulario: PropsDeFila['formulario'] }) {
  const filas = useFieldArray({ control: formulario.control, name: 'formas' });
  const error =
    formulario.formState.errors.formas?.root?.message ??
    formulario.formState.errors.formas?.message;
  return (
    <Bloque
      ancho="dosTercios"
      titulo="Presentaciones"
      nota="Cada presentación en la que llega. Quién la vende y a cuánto, en la ficha de cada proveedor."
      icono={ShoppingCart}
      tono="naranja"
    >
      <div className="space-y-3">
        <ul className="space-y-3">
          {filas.fields.map((campo, indice) => (
            <FilaDeForma
              key={campo.id}
              formulario={formulario}
              indice={indice}
              unidad={insumo.unidad}
              existentes={existentes}
              quitar={filas.fields.length > 1 ? () => filas.remove(indice) : undefined}
            />
          ))}
        </ul>
        <ErrorDeEnvio mensaje={error ?? null} />
        <Boton tamano="chico" icono={Plus} onClick={() => filas.append(VACIA)}>
          Agregar otra
        </Boton>
      </div>
    </Bloque>
  );
}

/** Cargar una o varias formas de compra de un insumo de una vez (pedido 114). */
export function FormularioDeFormas({ insumo, existentes, volver }: PropsDelFormulario) {
  const router = useRouter();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const { enviando, unaVez } = useUnaVez();
  const formulario = useForm<DatosDeFormasNuevas>({
    resolver: zodResolver(esquemaFormasNuevas),
    defaultValues: { formas: [VACIA] },
  });
  const cuantas = useWatch({ control: formulario.control, name: 'formas' })?.length ?? 1;
  const enviar = (datos: DatosDeFormasNuevas) =>
    unaVez(async () => {
      const resultado = await conRespuesta(() =>
        crearFormasDesdeElPanel({ ...datos, insumoId: insumo.id }),
      );
      setMensaje(resultado.ok ? null : resultado.mensaje);
      if (resultado.ok) router.push(volver);
    });
  return (
    <form onSubmit={formulario.handleSubmit(enviar)} noValidate className={CLASES_DE_GRILLA}>
      <Formas formulario={formulario} insumo={insumo} existentes={existentes} />
      <Costado
        titulo="Así queda"
        icono={ShoppingCart}
        vista={
          <VistaPrevia icono={ShoppingCart} titulo={insumo.nombre} nota={`${cuantas} para cargar`}>
            <p>Después, en cada proveedor, sumás lo que le comprás y a cuánto.</p>
          </VistaPrevia>
        }
        mensaje={mensaje}
        enviando={enviando}
        texto={cuantas === 1 ? 'Agregar forma de compra' : `Agregar ${cuantas} formas de compra`}
        cancelar={volver}
      />
    </form>
  );
}
