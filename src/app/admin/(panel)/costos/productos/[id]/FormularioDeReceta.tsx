'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Coins, ArrowDown, CheckCircle2, Package, Plus, Scale, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useFieldArray, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio, Lista } from '@/components/bento/Campos';
import { Costado } from '@/components/bento/Costado';
import { VistaQueSeRecalcula } from '@/components/panel/VistaQueSeRecalcula';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import type { InsumoParaReceta } from '@/lib/costos/consultas';
import { esquemaReceta, type DatosDeReceta } from '@/lib/costos/esquemas';
import { useGuardarConAviso } from '@/lib/costos/useGuardarConAviso';
import { ayudaDeLaCantidad } from '@/lib/costos/renglon';
import { useInsumoDelRenglon, type Cambio } from '@/lib/costos/useInsumoDelRenglon';
import { titulosDeLaReceta, type TitulosDeLaReceta } from '@/lib/costos/resumenDeReceta';
import { bajarSuaveHasta } from '@/lib/panel/scrollSuave';
import { guardarRecetaDesdeElPanel } from '../../acciones';

type Formulario = UseFormReturn<DatosDeReceta>;
type Props = {
  inicial: DatosDeReceta;
  insumos: InsumoParaReceta[];
  desactivados: string[];
  /** El tamaño, si es la receta de uno; nulo si es la del producto. */
  tamano: string | null;
  /** Si rinde unidades o gramos: lo que se vende por peso usa el costo de un gramo. */
  ayudaDelRinde: string;
  /** Al costado: lo que cuesta y deja hoy. */
  vista: ReactNode;
};

// Con varias recetas en la página (una por tamaño), cada campo lleva el tamaño en su id.
const idDe = (formulario: Formulario, nombre: string) => {
  const tamano = formulario.getValues('presentacionId');
  return tamano ? `${nombre}-${tamano}` : nombre;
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

/** Antes de cambiar un insumo ya elegido, se confirma en el mismo renglón. */
function ConfirmarCambio({ cambio, si, no }: { cambio: Cambio; si: () => void; no: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[13px] text-amber-900 ring-1 ring-amber-200"
    >
      <span className="flex-1 font-semibold">
        ¿Cambiar {cambio.desde} por {cambio.hacia}?
      </span>
      <Boton tamano="chico" estilo="oscuro" onClick={si}>
        Cambiar
      </Boton>
      <Boton tamano="chico" onClick={no}>
        Dejar {cambio.desde}
      </Boton>
    </div>
  );
}

function Renglon({ formulario, indice, insumos, quitar, desactivado }: PropsDeRenglon) {
  const errores = formulario.formState.errors.renglones?.[indice];
  const insumo = useInsumoDelRenglon(formulario, indice, insumos);
  return (
    <li className="space-y-2 rounded-2xl bg-secondary/40 p-4 md:p-5">
      <div className="grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_10rem_auto]">
        <Lista
          id={idDe(formulario, `insumo-${indice}`)}
          etiqueta={`Insumo ${indice + 1}`}
          className="bg-white"
          opciones={opcionesDe(insumos)}
          error={errores?.insumoId?.message}
          {...insumo.campo}
        />
        <Entrada
          id={idDe(formulario, `cantidad-${indice}`)}
          etiqueta="Cantidad"
          className="bg-white"
          inputMode="decimal"
          ayuda={ayudaDeLaCantidad(insumo.unidad)}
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
      {insumo.cambio ? (
        <ConfirmarCambio cambio={insumo.cambio} si={insumo.confirmar} no={insumo.cancelar} />
      ) : null}
      {desactivado ? (
        <p className="text-xs font-medium text-orange-700">
          Desactivado en Materia prima: la receta lo sigue usando.
        </p>
      ) : null}
    </li>
  );
}

/** Con una lista larga, el botón queda abajo: esto lo avisa y, al tocarlo, baja suave hasta él. */
function BajarParaAgregar({ destino }: { destino: string }) {
  return (
    <a
      href={`#${destino}`}
      onClick={(evento) => {
        evento.preventDefault();
        bajarSuaveHasta(destino);
      }}
      className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-orange-700 ring-1 ring-orange-200 transition-colors hover:bg-orange-100"
    >
      <ArrowDown size={14} aria-hidden="true" />
      Bajá para agregar un insumo
    </a>
  );
}

/** Los insumos de la receta con su cantidad, buscando por nombre. */
function Insumos({
  formulario,
  titulos,
  insumos,
  desactivados,
}: {
  formulario: Formulario;
  titulos: TitulosDeLaReceta;
  insumos: InsumoParaReceta[];
  desactivados: string[];
}) {
  const renglones = useFieldArray({ control: formulario.control, name: 'renglones' });
  // Lo elegido en cada renglón: un insumo desactivado se marca en el suyo.
  const elegidos = (useWatch({ control: formulario.control, name: 'renglones' }) ?? []).map(
    (r) => r.insumoId,
  );
  // El renglón nuevo va al final y recibe el foco: la página baja sola hasta él.
  const agregar = () => renglones.append({ insumoId: '', cantidad: '' }, { shouldFocus: true });
  return (
    <Bloque
      titulo={titulos.materiaPrima}
      nota="Cada insumo de Materia prima con la cantidad que usa esta receta, en su unidad."
      icono={Package}
      tono="naranja"
      accion={
        renglones.fields.length >= 3 ? (
          <BajarParaAgregar destino={idDe(formulario, 'agregar-insumo')} />
        ) : undefined
      }
    >
      <div className="space-y-4">
        <ul className="space-y-3">
          {renglones.fields.map((campo, indice) => (
            <Renglon
              key={campo.id}
              formulario={formulario}
              indice={indice}
              insumos={insumos}
              quitar={() => renglones.remove(indice)}
              desactivado={desactivados.includes(elegidos[indice] ?? '')}
            />
          ))}
        </ul>
        <ErrorDeEnvio mensaje={formulario.formState.errors.renglones?.message ?? null} />
        <Boton
          id={idDe(formulario, 'agregar-insumo')}
          estilo="oscuro"
          tamano="chico"
          icono={Plus}
          onClick={agregar}
        >
          Agregar insumo
        </Boton>
      </div>
    </Bloque>
  );
}

/** Lo que rinde la receta, en su tarjeta violeta: aparte de la materia prima que lleva. */
type PropsDeRinde = { formulario: Formulario; titulos: TitulosDeLaReceta; ayudaDelRinde: string };

function Rinde({ formulario, titulos, ayudaDelRinde }: PropsDeRinde) {
  const errores = formulario.formState.errors;
  return (
    <Bloque
      titulo={titulos.rinde}
      nota="Lo que sale de esta receta y lo que se pierde al hacerla."
      icono={Scale}
      tono="violeta"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Entrada
          id={idDe(formulario, 'rinde')}
          etiqueta="Rinde"
          inputMode="decimal"
          ayuda={ayudaDelRinde}
          error={errores.rinde?.message}
          {...formulario.register('rinde')}
        />
        <Entrada
          id={idDe(formulario, 'desperdicio')}
          etiqueta="Desperdicio (%)"
          inputMode="decimal"
          ayuda="De 0 a 100: lo que se tira, sumado al costo. 100 % lo duplica."
          error={errores.desperdicio?.message}
          {...formulario.register('desperdicio')}
        />
      </div>
    </Bloque>
  );
}

/** La receta: cuánto rinde, el desperdicio y los insumos con su cantidad. */
export function FormularioDeReceta({
  inicial,
  insumos,
  desactivados,
  tamano,
  ayudaDelRinde,
  vista,
}: Props) {
  const formulario = useForm<DatosDeReceta>({
    resolver: zodResolver(esquemaReceta),
    defaultValues: inicial,
  });
  const guardado = useGuardarConAviso(
    guardarRecetaDesdeElPanel,
    'Guardamos la receta. Los números ya están al día.',
  );
  const titulos = titulosDeLaReceta(tamano);
  return (
    <form
      onSubmit={formulario.handleSubmit(guardado.enviar)}
      noValidate
      className={CLASES_DE_GRILLA}
    >
      {/* Cada apartado en su tarjeta, con aire entre ellas (Santiago, 2026-11-28). */}
      <div className="min-w-0 space-y-6 md:col-span-6 xl:col-span-8">
        <Rinde formulario={formulario} titulos={titulos} ayudaDelRinde={ayudaDelRinde} />
        <Insumos
          formulario={formulario}
          titulos={titulos}
          insumos={insumos}
          desactivados={desactivados}
        />
      </div>
      <Costado
        titulo="Lo que cuesta y deja"
        icono={Coins}
        tono="azul"
        vista={
          <VistaQueSeRecalcula recalculando={guardado.enviando || guardado.recalculando}>
            {vista}
          </VistaQueSeRecalcula>
        }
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
