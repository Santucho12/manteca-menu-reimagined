import { AlertTriangle } from 'lucide-react';
import { Boton } from '@/components/bento/Botones';
import { CONFIRMAR, preguntaDe, type AccionConConfirmacion } from '@/lib/usuarios/pantalla';

type Props = {
  accion: AccionConConfirmacion;
  nombre: string;
  enviando: boolean;
  alConfirmar: () => void;
  alCancelar: () => void;
};

/** La pregunta antes de una acción que no se deshace sola, dentro de la misma tarjeta. */
export function Confirmacion({ accion, nombre, enviando, alConfirmar, alCancelar }: Props) {
  const peligrosa = CONFIRMAR[accion].variante === 'destructive';
  return (
    <div className="space-y-4 rounded-[20px] bg-orange-50 p-4 text-orange-900">
      <div className="flex items-start gap-3">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-sm font-semibold">{preguntaDe(accion, nombre)}</p>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Boton tamano="chico" estilo="fantasma" disabled={enviando} onClick={alCancelar}>
          Cancelar
        </Boton>
        <Boton
          tamano="chico"
          estilo={peligrosa ? 'peligro' : 'oscuro'}
          disabled={enviando}
          onClick={alConfirmar}
        >
          {CONFIRMAR[accion].texto}
        </Boton>
      </div>
    </div>
  );
}
