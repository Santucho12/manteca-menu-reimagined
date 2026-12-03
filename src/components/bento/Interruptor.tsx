import { cn } from '@/lib/utils';

type Props = {
  prendido: boolean;
  cambiar: () => void;
  /** Lo que se lee al lado; sin texto, la etiqueta queda solo para el lector de pantalla. */
  texto?: string;
  etiqueta?: string;
  deshabilitado?: boolean;
};

/** Un interruptor de prendido y apagado, oscuro cuando está prendido. */
export function Interruptor({ prendido, cambiar, texto, etiqueta, deshabilitado }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={prendido}
      aria-label={texto ? undefined : etiqueta}
      disabled={deshabilitado}
      onClick={cambiar}
      // A la izquierda: un botón centra su texto y, en dos renglones, lo alejaba de la llave (pedido 206).
      // Con el dedo, el toque vale aunque caiga apenas afuera de la llave (pedido 210).
      className="relative z-10 flex items-center gap-3 text-left text-sm font-semibold text-slate-700 disabled:opacity-50 pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-2.5 pointer-coarse:after:content-['']"
    >
      <span
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          prendido ? 'bg-slate-900' : 'bg-slate-200',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 size-5 rounded-full bg-white shadow transition-all',
            prendido ? 'left-[22px]' : 'left-0.5',
          )}
        />
      </span>
      {texto}
    </button>
  );
}
