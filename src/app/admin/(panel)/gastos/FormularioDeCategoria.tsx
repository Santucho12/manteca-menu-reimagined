'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Plus, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { Casilla } from '@/components/bento/Formulario';
import { Interruptor } from '@/components/bento/Interruptor';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import type { FilaDeCategoria as Categoria } from '@/lib/gastos/consultas';
import { esquemaCategoria, type DatosDeCategoria } from '@/lib/gastos/esquemas';
import { seDesactiva } from '@/lib/gastos/pantalla';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import {
  cambiarEstadoDeCategoriaDesdeElPanel,
  crearCategoriaDesdeElPanel,
  editarCategoriaDesdeElPanel,
} from './acciones-de-configuracion';

const VACIA: DatosDeCategoria = { nombre: '', pideProveedor: false };

const inicialDe = (c: Categoria): DatosDeCategoria => ({
  nombre: c.nombre,
  pideProveedor: c.pide_proveedor,
});

/** Sin categoría suma una nueva; con una, la edita. Al guardar vuelve a las tarjetas. */
function Formulario({ categoria, volver }: { categoria?: Categoria; volver: () => void }) {
  const router = useRouter();
  const inicial = categoria ? inicialDe(categoria) : VACIA;
  const { register, handleSubmit, formState } = useForm<DatosDeCategoria>({
    resolver: zodResolver(esquemaCategoria),
    defaultValues: inicial,
  });
  const registro = conValorInicial(register, inicial);
  const guardar = (datos: DatosDeCategoria) =>
    categoria
      ? editarCategoriaDesdeElPanel({ ...datos, id: categoria.id })
      : crearCategoriaDesdeElPanel(datos);
  const guardado = useGuardar(guardar, () => {
    toast.success(categoria ? 'Categoría guardada' : 'Categoría sumada');
    volver();
    router.refresh();
  });
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className="space-y-4">
      <Entrada
        id="nombre-de-categoria"
        etiqueta="Nombre"
        placeholder={categoria ? undefined : 'Ej: Limpieza, Packaging, Seguros'}
        error={formState.errors.nombre?.message}
        {...registro('nombre')}
      />
      <Casilla
        id="pide-proveedor"
        etiqueta="Pide proveedor"
        ayuda="Al cargar un gasto de esta categoría se elige el proveedor."
        {...registro('pideProveedor')}
      />
      <ErrorDeEnvio mensaje={guardado.mensaje} />
      <Boton
        type="submit"
        estilo={categoria ? 'principal' : 'oscuro'}
        icono={categoria ? Save : Plus}
        disabled={guardado.enviando}
        ancho
      >
        {categoria ? 'Guardar' : 'Sumar'}
      </Boton>
    </form>
  );
}

/** Prender o apagar la categoría, al toque: los gastos que ya la usan quedan como estaban. */
function EstadoDeCategoria({ categoria }: { categoria: Categoria }) {
  const router = useRouter();
  const { enviando, hacer } = useAccionDelMenu();
  const cambiar = async () => {
    const datos = { id: categoria.id, activo: !categoria.activo };
    if (await hacer(() => cambiarEstadoDeCategoriaDesdeElPanel(datos))) router.refresh();
  };
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4">
      <div>
        <p className="text-sm font-semibold text-slate-900">
          {categoria.activo ? 'Activa' : 'Desactivada'}
        </p>
        <p className="text-xs text-slate-500">
          Desactivada no aparece al cargar gastos; los que ya la usan quedan igual.
        </p>
      </div>
      <Interruptor
        prendido={categoria.activo}
        cambiar={cambiar}
        deshabilitado={enviando}
        etiqueta={`${categoria.activo ? 'Desactivar' : 'Activar'} ${categoria.nombre}`}
      />
    </div>
  );
}

type PropsDeVista = { categoria?: Categoria; volver: () => void };

/** La vista que reemplaza a las tarjetas dentro de la ventana. */
export function VistaDeCategoria({ categoria, volver }: PropsDeVista) {
  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={volver}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition-colors hover:text-slate-900"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Volver
      </button>
      <h3 className="font-display text-lg font-bold text-slate-900">
        {categoria ? categoria.nombre : 'Nueva categoría'}
      </h3>
      <Formulario categoria={categoria} volver={volver} />
      {/* La Mercadería no se desactiva: es la de las compras (pedido 169). */}
      {categoria && seDesactiva(categoria) ? <EstadoDeCategoria categoria={categoria} /> : null}
    </div>
  );
}
