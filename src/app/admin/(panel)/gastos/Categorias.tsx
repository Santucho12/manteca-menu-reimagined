'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Save, Tags } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { Casilla } from '@/components/bento/Formulario';
import { Interruptor } from '@/components/bento/Interruptor';
import { Chip } from '@/components/bento/Pildoras';
import { Ventana } from '@/components/bento/Ventana';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import type { FilaDeCategoria as Categoria } from '@/lib/gastos/consultas';
import { esquemaCategoria, type DatosDeCategoria } from '@/lib/gastos/esquemas';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { cn } from '@/lib/utils';
import {
  cambiarEstadoDeCategoriaDesdeElPanel,
  crearCategoriaDesdeElPanel,
  editarCategoriaDesdeElPanel,
} from './acciones-de-configuracion';

const VACIA: DatosDeCategoria = { nombre: '', pideProveedor: false, fija: false };

type PropsDelFormulario = { id?: string; inicial?: DatosDeCategoria; alTerminar?: () => void };

/** Sin id suma una categoría y queda vacío para la siguiente; con id la edita en su renglón. */
function FormularioDeCategoria({ id, inicial = VACIA, alTerminar }: PropsDelFormulario) {
  const router = useRouter();
  const sufijo = id ?? 'nueva';
  const { register, handleSubmit, reset, formState } = useForm<DatosDeCategoria>({
    resolver: zodResolver(esquemaCategoria),
    defaultValues: inicial,
  });
  const registro = conValorInicial(register, inicial);
  const guardar = (datos: DatosDeCategoria) =>
    id ? editarCategoriaDesdeElPanel({ ...datos, id }) : crearCategoriaDesdeElPanel(datos);
  const guardado = useGuardar(guardar, () => {
    toast.success(id ? 'Categoría guardada' : 'Categoría sumada');
    if (!id) reset(VACIA);
    alTerminar?.();
    router.refresh();
  });
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className="space-y-3">
      <Entrada
        id={`nombre-${sufijo}`}
        etiqueta={id ? 'Nombre' : 'Categoría nueva'}
        placeholder={id ? undefined : 'Ej: Limpieza, Packaging, Seguros'}
        error={formState.errors.nombre?.message}
        {...registro('nombre')}
      />
      <Casilla
        id={`pide-proveedor-${sufijo}`}
        etiqueta="Pide proveedor"
        ayuda="Al cargar un gasto de esta categoría se elige el proveedor."
        {...registro('pideProveedor')}
      />
      <Casilla
        id={`fija-${sufijo}`}
        etiqueta="Gasto fijo"
        ayuda="Se paga todos los meses, como el alquiler: en el Balance cuenta como fijo."
        {...registro('fija')}
      />
      <ErrorDeEnvio mensaje={guardado.mensaje} />
      <div className="flex justify-end gap-2">
        {id ? (
          <Boton estilo="cancelar" onClick={alTerminar}>
            Cancelar
          </Boton>
        ) : null}
        <Boton
          type="submit"
          estilo={id ? 'principal' : 'oscuro'}
          icono={id ? Save : Plus}
          disabled={guardado.enviando}
        >
          {id ? 'Guardar' : 'Sumar'}
        </Boton>
      </div>
    </form>
  );
}

/** Prender o apagar la categoría: los gastos que ya la usan quedan como estaban. */
function EstadoDeCategoria({ categoria }: { categoria: Categoria }) {
  const router = useRouter();
  const { enviando, hacer } = useAccionDelMenu();
  const cambiar = async () => {
    const datos = { id: categoria.id, activo: !categoria.activo };
    if (await hacer(() => cambiarEstadoDeCategoriaDesdeElPanel(datos))) router.refresh();
  };
  return (
    <Interruptor
      prendido={categoria.activo}
      cambiar={cambiar}
      deshabilitado={enviando}
      etiqueta={`${categoria.activo ? 'Desactivar' : 'Activar'} ${categoria.nombre}`}
    />
  );
}

function FilaDeCategoria({ categoria }: { categoria: Categoria }) {
  const [editando, setEditando] = useState(false);
  if (editando) {
    const inicial = {
      nombre: categoria.nombre,
      pideProveedor: categoria.pide_proveedor,
      fija: categoria.es_fija,
    };
    return (
      <li className="rounded-[20px] bg-slate-50 p-4">
        <FormularioDeCategoria
          id={categoria.id}
          inicial={inicial}
          alTerminar={() => setEditando(false)}
        />
      </li>
    );
  }
  return (
    <li
      className={cn(
        'flex items-center gap-3 rounded-[20px] px-3 py-2.5 hover:bg-slate-50',
        !categoria.activo && 'opacity-60',
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-slate-900">{categoria.nombre}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {categoria.pide_proveedor ? <Chip tono="violeta">Pide proveedor</Chip> : null}
          {categoria.es_fija ? <Chip tono="naranja">Gasto fijo</Chip> : null}
          {categoria.activo ? null : <Chip>Desactivada</Chip>}
          {categoria.de_sistema ? <Chip>Del sistema</Chip> : null}
        </div>
      </div>
      {categoria.de_sistema ? null : (
        <>
          <button
            type="button"
            aria-label={`Editar ${categoria.nombre}`}
            onClick={() => setEditando(true)}
            className="grid size-9 place-items-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <Pencil size={16} aria-hidden="true" />
          </button>
          <EstadoDeCategoria categoria={categoria} />
        </>
      )}
    </li>
  );
}

/** El botón "Categorías" del encabezado y su ventana: sumar, renombrar y desactivar ahí mismo. */
export function BotonDeCategorias({ categorias }: { categorias: Categoria[] }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <Boton icono={Tags} onClick={() => setAbierta(true)}>
        Categorías
      </Boton>
      <Ventana
        abierta={abierta}
        cerrar={() => setAbierta(false)}
        titulo="Categorías de gastos"
        nota="Sumá, renombrá o desactivá. Nada se borra."
        icono={Tags}
        tono="violeta"
        ancha
      >
        <ul aria-label="Categorías" className="space-y-0.5">
          {categorias.map((categoria) => (
            <FilaDeCategoria key={categoria.id} categoria={categoria} />
          ))}
        </ul>
        <div className="mt-6 border-t border-slate-100 pt-6">
          <FormularioDeCategoria />
        </div>
      </Ventana>
    </>
  );
}
