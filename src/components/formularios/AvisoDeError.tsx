import { cn } from '@/lib/utils';

const FORMAS = {
  // El error del formulario, escrito arriba de los botones.
  texto: 'text-sm text-rose-600 font-medium',
  // El del ingreso: una franja rosada, como los avisos del resto del panel.
  caja: 'rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700',
} as const;

type Props = { mensaje: string; variante?: keyof typeof FORMAS; className?: string };

/** Por que no se pudo, dicho para una persona. Va dentro de main: ahi lo buscan las pruebas. */
export function AvisoDeError({ mensaje, variante = 'texto', className }: Props) {
  return (
    <p role="alert" className={cn(FORMAS[variante], className)}>
      {mensaje}
    </p>
  );
}
