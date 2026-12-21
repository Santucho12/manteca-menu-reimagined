'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Package, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useFieldArray, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { conRespuesta } from '@/lib/formularios/conRespuesta';
import { useUnaVez } from '@/lib/formularios/useUnaVez';
import {
  esquemaUnionesNuevas,
  opcionesDeFormas,
  type DatosDeUnionesNuevas,
} from '@/lib/proveedores/loQueLeCompras';
import type { FormaParaUnir } from '@/lib/proveedores/uniones';
import { crearUnionesDesdeElPanel } from '../../acciones';
import { FilaDeUnion, QueEsElPrecioDeReferencia } from './FilaDeUnion';

type Props = { proveedor: { id: string; nombre: string }; formas: FormaParaUnir[] };
type Formulario = UseFormReturn<DatosDeUnionesNuevas>;

const VACIA = { formaId: '', precio: '' };

function Uniones({ formulario, formas }: { formulario: Formulario; formas: FormaParaUnir[] }) {
  const filas = useFieldArray({ control: formulario.control, name: 'uniones' });
  const errores = formulario.formState.errors.uniones;
  const opciones = opcionesDeFormas(formas);
  return (
    <Bloque
      ancho="dosTercios"
      titulo="Para sumar"
      nota="Cada insumo en la presentación que te vende y, si lo sabés, a cuánto."
      icono={Package}
      tono="naranja"
    >
      <div className="space-y-3">
        <ul className="space-y-3">
          {filas.fields.map((campo, indice) => (
            <FilaDeUnion
              key={campo.id}
              indice={indice}
              opciones={opciones}
              registro={{
                formaId: formulario.register(`uniones.${indice}.formaId`),
                precio: formulario.register(`uniones.${indice}.precio`),
              }}
              errores={errores?.[indice]}
              quitar={filas.fields.length > 1 ? () => filas.remove(indice) : undefined}
            />
          ))}
        </ul>
        <QueEsElPrecioDeReferencia />
        <ErrorDeEnvio mensaje={errores?.root?.message ?? errores?.message ?? null} />
        <Boton tamano="chico" icono={Plus} onClick={() => filas.append(VACIA)}>
          Agregar otra
        </Boton>
      </div>
    </Bloque>
  );
}

/** Sumar de una vez varias cosas que se le compran a un proveedor, con su precio (pedido 114). */
export function FormularioDeUniones({ proveedor, formas }: Props) {
  const router = useRouter();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const { enviando, unaVez } = useUnaVez();
  const formulario = useForm<DatosDeUnionesNuevas>({
    resolver: zodResolver(esquemaUnionesNuevas),
    defaultValues: { uniones: [VACIA] },
  });
  const cuantas = useWatch({ control: formulario.control, name: 'uniones' })?.length ?? 1;
  const ficha = `/admin/proveedores/${proveedor.id}`;
  const enviar = (datos: DatosDeUnionesNuevas) =>
    unaVez(async () => {
      const resultado = await conRespuesta(() =>
        crearUnionesDesdeElPanel({ ...datos, proveedorId: proveedor.id }),
      );
      setMensaje(resultado.ok ? null : resultado.mensaje);
      if (resultado.ok) router.push(ficha);
    });
  return (
    <form onSubmit={formulario.handleSubmit(enviar)} noValidate className={CLASES_DE_GRILLA}>
      <Uniones formulario={formulario} formas={formas} />
      <Costado
        titulo="Así queda"
        icono={Package}
        vista={
          <VistaPrevia icono={Package} titulo={proveedor.nombre} nota={`${cuantas} para sumar`}>
            <p>Al cargarle una compra, te ofrece solo lo que le comprás.</p>
          </VistaPrevia>
        }
        mensaje={mensaje}
        enviando={enviando}
        texto={cuantas === 1 ? 'Agregar' : `Agregar ${cuantas}`}
        cancelar={ficha}
      />
    </form>
  );
}
