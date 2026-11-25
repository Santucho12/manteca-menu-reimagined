'use client';

import { Package, Plus } from 'lucide-react';
import { useFieldArray, type UseFormReturn } from 'react-hook-form';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Bloque } from '@/components/bento/Grilla';
import { opcionesDeFormas, type DatosDeAltaDeProveedor } from '@/lib/proveedores/loQueLeCompras';
import type { FormaParaUnir } from '@/lib/proveedores/uniones';
import { FilaDeUnion, QueEsElPrecioDeReferencia } from './[id]/lo-que-le-compras/FilaDeUnion';

type Props = { formulario: UseFormReturn<DatosDeAltaDeProveedor>; formas: FormaParaUnir[] };

export const UNION_VACIA = { formaId: '', precio: '' };

const SinMateriaPrima = () => (
  <div className="space-y-3 text-sm text-slate-500">
    <p>Todavía no hay nada cargado en Materia prima para elegir. Podés sumarlo después.</p>
    <BotonEnlace href="/admin/materia-prima/nuevo" icono={Plus} tamano="chico">
      Nuevo insumo
    </BotonEnlace>
  </div>
);

/** Qué se le compra, elegido de Materia prima: opcional, y se pueden sumar varias. */
export function LoQueLeComprasAlCargar({ formulario, formas }: Props) {
  const filas = useFieldArray({ control: formulario.control, name: 'uniones' });
  const errores = formulario.formState.errors.uniones;
  const opciones = opcionesDeFormas(formas);
  return (
    <Bloque
      ancho="dosTercios"
      titulo="Lo que le comprás"
      nota="Opcional. Cada insumo en la presentación que te vende y, si lo sabés, a cuánto."
      icono={Package}
      tono="naranja"
    >
      {formas.length === 0 ? (
        <SinMateriaPrima />
      ) : (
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
          <Boton tamano="chico" icono={Plus} onClick={() => filas.append(UNION_VACIA)}>
            Agregar otra
          </Boton>
        </div>
      )}
    </Bloque>
  );
}
