'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Contact, Save, Truck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch, type Control, type FieldErrors } from 'react-hook-form';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio, Texto } from '@/components/bento/Campos';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import type { DatosDeProveedor } from '@/lib/proveedores/esquemas';
import {
  esquemaAltaDeProveedor,
  textoDeLoQueLeCompras,
  unionesElegidas,
  type DatosDeAltaDeProveedor,
} from '@/lib/proveedores/loQueLeCompras';
import type { FormaParaUnir } from '@/lib/proveedores/uniones';
import { useGuardarProveedor } from '@/lib/proveedores/useGuardarProveedor';
import { Pregunta } from '@/components/bento/Pregunta';
import { crearProveedorDesdeElPanel, editarProveedorDesdeElPanel } from './acciones';
import { LoQueLeComprasAlCargar, UNION_VACIA } from './LoQueLeComprasAlCargar';

/** Cómo va a quedar la ficha, con lo escrito hasta ahora. */
function VistaPrevia({
  control,
  alta,
}: {
  control: Control<DatosDeAltaDeProveedor>;
  alta: boolean;
}) {
  const [nombre, telefono, ubicacion, uniones] = useWatch({
    control,
    name: ['nombre', 'telefono', 'ubicacion', 'uniones'],
  });
  const cuantas = unionesElegidas({ uniones: uniones ?? [] }).uniones.length;
  return (
    <div className="rounded-[22px] bg-slate-50 p-5 ring-1 ring-slate-200">
      <span className="grid size-11 place-items-center rounded-full bg-violet-50 text-violet-700">
        <Truck size={20} aria-hidden="true" />
      </span>
      <p className="mt-3 break-words font-display text-2xl font-bold tracking-tight text-slate-900">
        {nombre?.trim() || 'Nombre del proveedor'}
      </p>
      {alta ? <p className="text-[13px] text-slate-500">{textoDeLoQueLeCompras(cuantas)}</p> : null}
      <ul className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-[13px] text-slate-600">
        <li>
          {telefono?.trim()
            ? `WhatsApp: ${telefono}`
            : 'Sin teléfono: no va a tener botón de WhatsApp.'}
        </li>
        {ubicacion?.trim() ? <li>{ubicacion}</li> : null}
      </ul>
    </div>
  );
}

type Registro = ReturnType<typeof conValorInicial<DatosDeAltaDeProveedor>>;

/** Los datos del proveedor: solo el nombre es obligatorio. */
function Campos({
  registro,
  errors,
}: {
  registro: Registro;
  errors: FieldErrors<DatosDeAltaDeProveedor>;
}) {
  return (
    <Bloque
      ancho="dosTercios"
      titulo="El proveedor"
      nota="Solo el nombre es obligatorio."
      icono={Contact}
      tono="violeta"
    >
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Entrada
            id="nombre"
            etiqueta="Nombre"
            error={errors.nombre?.message}
            {...registro('nombre')}
          />
          <Entrada
            id="telefono"
            etiqueta="Teléfono de WhatsApp"
            inputMode="tel"
            ayuda="Con la característica, por ejemplo 11 2345-6789."
            error={errors.telefono?.message}
            {...registro('telefono')}
          />
          <Entrada
            id="ubicacion"
            etiqueta="Ubicación"
            error={errors.ubicacion?.message}
            {...registro('ubicacion')}
          />
        </div>
        <Texto
          id="observaciones"
          etiqueta="Observaciones"
          ayuda="Acá va también el alias, el CBU o el CUIT."
          error={errors.observaciones?.message}
          {...registro('observaciones')}
        />
      </div>
    </Bloque>
  );
}

/** Al cargarlo vienen las formas para elegir qué se le compra; al editarlo, no. */
type Props = { inicial: DatosDeProveedor; id?: string; formas?: FormaParaUnir[] };

/** Cargar (sin id) o corregir (con id) un proveedor. Si el nombre ya existe, pregunta. */
export function FormularioDeProveedor({ inicial, id, formas }: Props) {
  const router = useRouter();
  const guardar = (datos: DatosDeAltaDeProveedor, confirmar: boolean) =>
    id
      ? editarProveedorDesdeElPanel({ ...datos, id })
      : crearProveedorDesdeElPanel({ ...datos, confirmar });
  const guardado = useGuardarProveedor<DatosDeAltaDeProveedor>(guardar, (nuevo) =>
    router.push(`/admin/proveedores/${nuevo}`),
  );
  const valores = { ...inicial, uniones: formas ? [UNION_VACIA] : [] };
  const formulario = useForm<DatosDeAltaDeProveedor>({
    resolver: zodResolver(esquemaAltaDeProveedor),
    defaultValues: valores,
  });
  const { handleSubmit, control, formState } = formulario;
  const registro = conValorInicial(formulario.register, valores);
  const { errors } = formState;
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className={CLASES_DE_GRILLA}>
      <div className="space-y-4 md:col-span-6 xl:col-span-8">
        <Campos registro={registro} errors={errors} />
        {formas ? <LoQueLeComprasAlCargar formulario={formulario} formas={formas} /> : null}
      </div>
      <Bloque
        ancho="tercio"
        className="md:col-span-6 xl:sticky xl:top-6 xl:col-span-4"
        titulo="Así queda"
        icono={Truck}
        tono="apagado"
      >
        <VistaPrevia control={control} alta={Boolean(formas)} />
        <div className="mt-5 space-y-2.5">
          <ErrorDeEnvio mensaje={guardado.mensaje} />
          {guardado.repetido ? (
            <Pregunta
              titulo={`Ya hay un proveedor llamado ${guardado.repetido.nombre}.`}
              lista={[]}
              pie="¿Lo cargás igual?"
              enviando={guardado.enviando}
              alConfirmar={handleSubmit(guardado.confirmar)}
              alVolver={guardado.volver}
            />
          ) : (
            <>
              <Boton
                type="submit"
                estilo="principal"
                tamano="grande"
                ancho
                icono={Save}
                disabled={guardado.enviando}
              >
                {guardado.enviando ? 'Guardando...' : id ? 'Guardar' : 'Cargar proveedor'}
              </Boton>
              <BotonEnlace
                href={id ? `/admin/proveedores/${id}` : '/admin/proveedores'}
                estilo="cancelar"
                ancho
              >
                Cancelar
              </BotonEnlace>
            </>
          )}
        </div>
      </Bloque>
    </form>
  );
}
