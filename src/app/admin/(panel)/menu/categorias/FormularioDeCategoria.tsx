'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { FormProvider, useForm } from 'react-hook-form';
import { CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { esquemaCategoria, type DatosDeCategoria } from '@/lib/menu/esquemas';
import { useGuardado } from '@/lib/menu/useGuardado';
import { useSubidaDeFoto } from '@/lib/menu/useSubidaDeFoto';
import { guardarCategoriaDelMenu } from '../acciones';
import { Pregunta } from '@/components/bento/Pregunta';
import { DatosDeLaCategoria } from './DatosDeLaCategoria';
import { FormasDeVenta } from './FormasDeVenta';
import { ResumenDeLaCategoria } from './ResumenDeLaCategoria';

type Props = { inicial: DatosDeCategoria; localId: string };

/** Crear (sin id) o editar (con id) una categoría del menú y cómo se vende. */
export function FormularioDeCategoria({ inicial, localId }: Props) {
  const router = useRouter();
  const formulario = useForm<DatosDeCategoria>({
    resolver: zodResolver(esquemaCategoria),
    defaultValues: inicial,
  });
  // Mientras sube, no se guarda: la categoría quedaba sin la foto nueva y sin aviso (pedido 242).
  const subida = useSubidaDeFoto(localId, (ruta) => formulario.setValue('foto', ruta));
  const guardado = useGuardado(guardarCategoriaDelMenu, () => router.push('/admin/menu'));
  // Si el cambio deja productos sin precio, la base avisa y se pregunta antes de ocultarlos.
  const pregunta = guardado.pendiente ? (
    <Pregunta
      titulo="Estos productos se van a ocultar porque quedan sin precio:"
      lista={guardado.pendiente}
      enviando={guardado.enviando}
      alConfirmar={guardado.confirmar}
      alVolver={guardado.cancelar}
    />
  ) : undefined;
  return (
    <FormProvider {...formulario}>
      <form
        onSubmit={formulario.handleSubmit(guardado.enviar)}
        noValidate
        className={CLASES_DE_GRILLA}
      >
        <div className="space-y-4 md:col-span-6 xl:col-span-8">
          <DatosDeLaCategoria inicial={inicial} subida={subida} />
          <FormasDeVenta />
        </div>
        <ResumenDeLaCategoria
          enviando={guardado.enviando}
          subiendo={subida.subiendo}
          mensaje={guardado.mensaje}
          nuevo={!inicial.id}
          pregunta={pregunta}
        />
      </form>
    </FormProvider>
  );
}
