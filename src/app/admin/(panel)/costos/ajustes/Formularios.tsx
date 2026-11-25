'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Save } from 'lucide-react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { Chip } from '@/components/bento/Pildoras';
import {
  esquemaAgregado,
  esquemaMargenes,
  type DatosDeAgregado,
  type DatosDeMargenes,
} from '@/lib/costos/esquemas';
import { useGuardarConAviso } from '@/lib/costos/useGuardarConAviso';
import { guardarAgregadoDesdeElPanel, guardarMargenesDesdeElPanel } from '../acciones';

const Listo = ({ texto }: { texto: string | null }) =>
  texto ? (
    <p
      role="status"
      className="flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700"
    >
      <CheckCircle2 size={15} aria-hidden="true" /> {texto}
    </p>
  ) : null;

/** El margen objetivo da el precio sugerido; debajo del mínimo, el producto avisa. */
export function FormularioDeMargenes({ inicial }: { inicial: DatosDeMargenes }) {
  const { register, handleSubmit, formState } = useForm<DatosDeMargenes>({
    resolver: zodResolver(esquemaMargenes),
    defaultValues: inicial,
  });
  const guardado = useGuardarConAviso(guardarMargenesDesdeElPanel, 'Guardamos los márgenes.');
  const errores = formState.errors;
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Entrada
          id="objetivo"
          etiqueta="Margen objetivo (%)"
          type="number"
          ayuda="Lo que querés ganar: da el precio sugerido."
          error={errores.objetivo?.message}
          {...register('objetivo', { valueAsNumber: true })}
        />
        <Entrada
          id="minimo"
          etiqueta="Margen mínimo (%)"
          type="number"
          ayuda="Debajo de esto, el producto avisa en Inicio."
          error={errores.minimo?.message}
          {...register('minimo', { valueAsNumber: true })}
        />
      </div>
      <ErrorDeEnvio mensaje={guardado.error} />
      <Listo texto={guardado.listo} />
      <Boton type="submit" estilo="principal" icono={Save} disabled={guardado.enviando}>
        {guardado.enviando ? 'Guardando...' : 'Guardar márgenes'}
      </Boton>
    </form>
  );
}

type FormaDelMenu = {
  nombre: string;
  /** Cuánto es, del Menú («12 unidades»), o null si el Menú no lo dice. */
  medida: string | null;
  /** La categoría en el Menú, donde se cambia la medida. */
  enMenu: string;
};
type PropsDeAgregado = FormaDelMenu & { presentacionId: string; inicial: DatosDeAgregado };

/** Cuánto es la forma, como lo dice el Menú: acá solo se ve, y el enlace lleva a cambiarlo. */
function MedidaDelMenu({ nombre, medida, enMenu }: FormaDelMenu) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Chip>{medida ?? 'Sin medida'}</Chip>
      <Link
        href={enMenu}
        aria-label={`Cambiar ${nombre} en el Menú`}
        className="text-xs font-semibold text-slate-500 hover:text-slate-900 hover:underline"
      >
        Cambiar en el Menú
      </Link>
    </span>
  );
}

/** El monto fijo que se suma a una forma de venta (la caja, la bolsa). */
export function FormularioDeAgregado({ presentacionId, inicial, ...forma }: PropsDeAgregado) {
  const { register, handleSubmit, formState } = useForm<DatosDeAgregado>({
    resolver: zodResolver(esquemaAgregado),
    defaultValues: inicial,
  });
  const guardar = (datos: DatosDeAgregado) =>
    guardarAgregadoDesdeElPanel({ ...datos, presentacionId });
  const guardado = useGuardarConAviso(guardar, 'Guardado.');
  const errores = formState.errors;
  return (
    <form
      onSubmit={handleSubmit(guardado.enviar)}
      noValidate
      aria-label={forma.nombre}
      className="space-y-3 rounded-[22px] bg-slate-50 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">{forma.nombre}</p>
        <MedidaDelMenu {...forma} />
      </div>
      <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Entrada
          id={`agregado-${presentacionId}`}
          etiqueta="Agregado"
          prefijo="$"
          inputMode="decimal"
          className="bg-white"
          error={errores.agregado?.message}
          {...register('agregado')}
        />
        <Boton
          type="submit"
          tamano="chico"
          icono={Save}
          disabled={guardado.enviando}
          className="sm:mt-7"
        >
          Guardar
        </Boton>
      </div>
      <ErrorDeEnvio mensaje={guardado.error} />
      <Listo texto={guardado.listo} />
    </form>
  );
}
