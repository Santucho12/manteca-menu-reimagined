import { AlertTriangle, Check } from 'lucide-react';
import { useId } from 'react';
import { Boton } from './Botones';

type Props = {
  titulo: string;
  lista: string[];
  /** Lo que va debajo de la lista: la pregunta. */
  pie?: string;
  enviando: boolean;
  alConfirmar: () => void;
  alVolver: () => void;
};

/** Algo que frena el guardado hasta confirmarlo: un precio que se pisa, productos que se ocultan. */
export function Pregunta({ titulo, lista, pie, enviando, alConfirmar, alVolver }: Props) {
  const id = useId();
  return (
    <div role="alertdialog" aria-labelledby={id} className="space-y-3 rounded-2xl bg-orange-50 p-4">
      <p id={id} className="flex items-start gap-2 text-sm font-semibold text-orange-800">
        <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        {titulo}
      </p>
      {lista.length === 0 ? null : (
        <ul className="space-y-1 pl-6 text-[13px] text-orange-900">
          {lista.map((texto) => (
            <li key={texto} className="list-disc">
              {texto}
            </li>
          ))}
        </ul>
      )}
      {pie ? <p className="text-[13px] font-semibold text-orange-900">{pie}</p> : null}
      <div className="flex flex-col gap-2">
        <Boton estilo="oscuro" icono={Check} ancho disabled={enviando} onClick={alConfirmar}>
          Confirmar
        </Boton>
        <Boton ancho onClick={alVolver}>
          Volver
        </Boton>
      </div>
    </div>
  );
}
