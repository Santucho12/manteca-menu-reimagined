import { useState, type ChangeEvent } from 'react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import type { DatosDeReceta } from './esquemas';
import type { InsumoParaReceta } from './receta';
import { cambioDeInsumo } from './renglon';

export type Cambio = { desde: string; hacia: string; nuevo: string };
type Formulario = UseFormReturn<DatosDeReceta>;

// Al elegir otro insumo: si ya había uno, la lista vuelve al anterior y queda esperando confirmar.
function alElegir(
  actual: string,
  insumos: InsumoParaReceta[],
  seguir: (e: ChangeEvent<HTMLSelectElement>) => void,
  preguntar: (c: Cambio) => void,
) {
  return (evento: ChangeEvent<HTMLSelectElement>) => {
    const nuevo = evento.target.value;
    const pide = cambioDeInsumo(actual, nuevo, insumos);
    if (!pide) return seguir(evento);
    evento.target.value = actual;
    preguntar({ ...pide, nuevo });
  };
}

/** El insumo del renglón: si ya había uno, el cambio espera la confirmación (Santiago, 2026-11-28). */
export function useInsumoDelRenglon(
  formulario: Formulario,
  indice: number,
  insumos: InsumoParaReceta[],
) {
  const nombre = `renglones.${indice}.insumoId` as const;
  const actual = useWatch({ control: formulario.control, name: nombre }) ?? '';
  const [cambio, setCambio] = useState<Cambio | null>(null);
  const campo = formulario.register(nombre);
  return {
    campo: { ...campo, onChange: alElegir(actual, insumos, campo.onChange, setCambio) },
    cambio,
    cancelar: () => setCambio(null),
    confirmar: () => {
      formulario.setValue(nombre, cambio!.nuevo, { shouldDirty: true, shouldValidate: true });
      setCambio(null);
    },
    unidad: insumos.find((i) => i.id === actual)?.unidad ?? null,
  };
}
