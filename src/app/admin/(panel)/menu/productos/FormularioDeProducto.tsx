'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { esquemaProducto, type DatosDeProducto } from '@/lib/menu/esquemas';
import { textoDelPrecioQuePisa } from '@/lib/menu/pisar';
import { useAvisoDePisar } from '@/lib/menu/useAvisoDePisar';
import { useGuardado } from '@/lib/menu/useGuardado';
import {
  usePreciosSegunCategoria,
  type OpcionDeCategoria,
} from '@/lib/menu/usePreciosSegunCategoria';
import { guardarProductoDelMenu } from '../acciones';
import { Pregunta } from '@/components/bento/Pregunta';
import { DatosDelProducto, PreciosDelProducto } from './CamposDelProducto';
import { ResumenDelProducto } from './ResumenDelProducto';

type Aviso = ReturnType<typeof useAvisoDePisar>;
type Guardado = ReturnType<typeof useGuardado<DatosDeProducto>>;

// Lo que frena el guardado: un precio que pisa el de la categoría, o productos que quedan ocultos.
function preguntaDe(aviso: Aviso, guardado: Guardado) {
  if (aviso.pendiente) {
    return (
      <Pregunta
        titulo={`Este producto está tomando el precio de ${aviso.pendiente.categoria}.`}
        lista={aviso.pendiente.precios.map(textoDelPrecioQuePisa)}
        pie="¿Seguro que querés pisarlo?"
        enviando={guardado.enviando}
        alConfirmar={aviso.confirmar}
        alVolver={aviso.volver}
      />
    );
  }
  if (!guardado.pendiente) return undefined;
  return (
    <Pregunta
      titulo="Estos productos se van a ocultar porque quedan sin precio:"
      lista={guardado.pendiente}
      enviando={guardado.enviando}
      alConfirmar={guardado.confirmar}
      alVolver={guardado.cancelar}
    />
  );
}

type Props = { inicial: DatosDeProducto; opciones: OpcionDeCategoria[]; pie?: ReactNode };

// Los precios siguen a la categoría elegida: necesita estar dentro del FormProvider.
function Contenido({
  inicial,
  opciones,
  aviso,
  guardado,
  pie,
}: Props & { aviso: Aviso; guardado: Guardado }) {
  const categoria = usePreciosSegunCategoria(opciones);
  return (
    <>
      <div className="space-y-4 md:col-span-6 xl:col-span-8">
        <DatosDelProducto inicial={inicial} opciones={opciones} />
        <PreciosDelProducto categoria={categoria} />
      </div>
      <ResumenDelProducto
        categoria={categoria}
        enviando={guardado.enviando}
        mensaje={guardado.mensaje}
        nuevo={!inicial.id}
        pregunta={preguntaDe(aviso, guardado)}
        pie={pie}
      />
    </>
  );
}

/** Crear (sin id) o editar (con id) un producto del menú, con sus precios. */
export function FormularioDeProducto({ inicial, opciones, pie }: Props) {
  const router = useRouter();
  const formulario = useForm<DatosDeProducto>({
    resolver: zodResolver(esquemaProducto),
    defaultValues: inicial,
  });
  const guardado = useGuardado(guardarProductoDelMenu, () => router.push('/admin/menu'));
  // Si un precio nuevo pisa el de la categoría, primero se pregunta (pedido 82).
  const aviso = useAvisoDePisar(opciones, guardado.enviar);
  return (
    <FormProvider {...formulario}>
      <form
        onSubmit={formulario.handleSubmit(aviso.revisar)}
        noValidate
        className={CLASES_DE_GRILLA}
      >
        <Contenido
          inicial={inicial}
          opciones={opciones}
          aviso={aviso}
          guardado={guardado}
          pie={pie}
        />
      </form>
    </FormProvider>
  );
}
