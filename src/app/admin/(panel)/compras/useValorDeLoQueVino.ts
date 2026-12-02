import { useWatch, type Control } from 'react-hook-form';
import { totalDeLaCompra } from '@/lib/compras/pantalla';
import { centavosDeMonto } from '@/lib/gastos/plata';
import { contenidoDeTexto } from '@/lib/materia-prima/esquemas';

type ConLoQueVino = { renglones: { cantidad: string; precio: string }[]; otrosCargos: string };

/** Lo que suma lo que vino mientras se escribe: los artículos más los otros cargos. */
export function useValorDeLoQueVino(control: Control<ConLoQueVino>): number {
  const [renglones, otros] = useWatch({ control, name: ['renglones', 'otrosCargos'] });
  const filas = (renglones ?? []).map((r) => ({
    cantidad: contenidoDeTexto(r.cantidad) ?? 0,
    precioCentavos: centavosDeMonto(r.precio) ?? 0,
  }));
  return totalDeLaCompra(filas, centavosDeMonto(otros ?? '') ?? 0);
}
