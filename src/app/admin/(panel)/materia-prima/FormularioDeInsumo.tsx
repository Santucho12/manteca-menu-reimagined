'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Package } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Entrada, Texto } from '@/components/bento/Campos';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { Opciones } from '@/components/bento/Formulario';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { Pregunta } from '@/components/bento/Pregunta';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import { rutaDelSegundoPaso } from '@/lib/materia-prima/alta';
import { esquemaInsumo, type DatosDeInsumo } from '@/lib/materia-prima/esquemas';
import { OPCIONES_DE_UNIDAD, textoDeUnidad } from '@/lib/materia-prima/pantalla';
import { useGuardarProveedor } from '@/lib/proveedores/useGuardarProveedor';
import { crearInsumoDesdeElPanel, editarInsumoDesdeElPanel } from './acciones';

type Props = { inicial: DatosDeInsumo; id?: string };

const AL_CARGAR = 'En el paso 2 le cargás en qué presentaciones llega.';
const AL_EDITAR = 'Cómo se compra se cambia abajo, en su bloque.';

/** Cargar (sin id) o corregir (con id) un insumo. Si el nombre ya existe, pregunta. */
export function FormularioDeInsumo({ inicial, id }: Props) {
  const router = useRouter();
  const guardar = (datos: DatosDeInsumo, confirmar: boolean) =>
    id
      ? editarInsumoDesdeElPanel({ ...datos, id })
      : crearInsumoDesdeElPanel({ ...datos, confirmar });
  // Al cargar uno nuevo sigue al paso 2, cómo se compra; al corregirlo vuelve a su ficha.
  const guardado = useGuardarProveedor(guardar, (nuevo) =>
    router.push(id ? `/admin/materia-prima/${id}` : rutaDelSegundoPaso(nuevo)),
  );
  const { register, handleSubmit, control, formState } = useForm<DatosDeInsumo>({
    resolver: zodResolver(esquemaInsumo),
    defaultValues: inicial,
  });
  const registro = conValorInicial(register, inicial);
  const [nombre, unidad] = useWatch({ control, name: ['nombre', 'unidad'] });
  const pregunta = guardado.repetido ? (
    <Pregunta
      titulo={`Ya hay un insumo llamado ${guardado.repetido.nombre}.`}
      lista={[]}
      pie="¿Lo cargás igual?"
      enviando={guardado.enviando}
      alConfirmar={handleSubmit(guardado.confirmar)}
      alVolver={guardado.volver}
    />
  ) : undefined;
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className={CLASES_DE_GRILLA}>
      <Bloque ancho="dosTercios" titulo="El insumo" icono={Package} tono="naranja">
        <div className="space-y-6">
          <Entrada
            id="nombre"
            etiqueta="Nombre"
            placeholder="Ej.: Harina 000"
            error={formState.errors.nombre?.message}
            {...registro('nombre')}
          />
          <Controller
            control={control}
            name="unidad"
            render={({ field }) => (
              <Opciones
                nombre="unidad"
                etiqueta="En qué se mide en las recetas"
                opciones={OPCIONES_DE_UNIDAD}
                valor={field.value}
                alCambiar={field.onChange}
              />
            )}
          />
          <Texto
            id="observaciones"
            etiqueta="Observaciones"
            error={formState.errors.observaciones?.message}
            {...registro('observaciones')}
          />
        </div>
      </Bloque>
      <Costado
        titulo="Así queda"
        icono={Package}
        vista={
          <VistaPrevia
            icono={Package}
            titulo={nombre?.trim() || 'Nombre del insumo'}
            nota={unidad ? `Se mide en ${textoDeUnidad(unidad).toLowerCase()}` : undefined}
          >
            <p>{id ? AL_EDITAR : AL_CARGAR}</p>
          </VistaPrevia>
        }
        mensaje={guardado.mensaje}
        enviando={guardado.enviando}
        texto={id ? 'Guardar' : 'Cargar y seguir'}
        cancelar={id ? `/admin/materia-prima/${id}` : '/admin/materia-prima'}
        pregunta={pregunta}
      />
    </form>
  );
}
