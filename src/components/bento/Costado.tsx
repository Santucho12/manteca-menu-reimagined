import { Save, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Boton, BotonEnlace } from './Botones';
import { ErrorDeEnvio } from './Campos';
import { Bloque } from './Grilla';
import type { Tono } from './tonos';

type Props = {
  titulo: string;
  icono: LucideIcon;
  tono?: Tono;
  nota?: string;
  /** La vista previa de lo que se está cargando. */
  vista?: ReactNode;
  mensaje: string | null;
  enviando: boolean;
  /** El texto del botón principal: «Cargar insumo», «Guardar». */
  texto: string;
  /** Adónde vuelve Cancelar. */
  cancelar: string;
  /** Una pregunta que frena el guardado: reemplaza a los botones hasta que se responde. */
  pregunta?: ReactNode;
  /** Debajo de los botones: quién lo cargó, desactivar. */
  pie?: ReactNode;
};

/** El costado de un formulario: fijo al bajar, con la vista previa, guardar y cancelar. */
export function Costado({
  titulo,
  icono,
  tono = 'apagado',
  nota,
  vista,
  mensaje,
  enviando,
  texto,
  cancelar,
  pregunta,
  pie,
}: Props) {
  return (
    <Bloque
      ancho="tercio"
      className="md:col-span-6 xl:sticky xl:top-6 xl:col-span-4"
      titulo={titulo}
      nota={nota}
      icono={icono}
      tono={tono}
    >
      {vista}
      <div className={vista ? 'mt-5 space-y-2.5' : 'space-y-2.5'}>
        <ErrorDeEnvio mensaje={mensaje} />
        {pregunta ?? (
          <>
            <Boton
              type="submit"
              estilo="principal"
              tamano="grande"
              ancho
              icono={Save}
              disabled={enviando}
            >
              {enviando ? 'Guardando...' : texto}
            </Boton>
            <BotonEnlace href={cancelar} estilo="cancelar" ancho>
              Cancelar
            </BotonEnlace>
          </>
        )}
      </div>
      {pie ? <div className="mt-5 space-y-2">{pie}</div> : null}
    </Bloque>
  );
}

/** La tarjeta clara de la vista previa: un ícono, el nombre grande, una línea y lo demás debajo. */
export function VistaPrevia({
  icono: Icono,
  titulo,
  nota,
  children,
}: {
  icono: LucideIcon;
  titulo: string;
  nota?: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-[22px] bg-slate-50 p-5 ring-1 ring-slate-200">
      <span className="grid size-11 place-items-center rounded-full bg-white text-slate-700 shadow-sm">
        <Icono size={20} aria-hidden="true" />
      </span>
      <p className="mt-3 break-words font-display text-2xl font-bold tracking-tight text-slate-900">
        {titulo}
      </p>
      {nota ? <p className="text-[13px] text-slate-500">{nota}</p> : null}
      {children ? (
        <div className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-[13px] text-slate-600">
          {children}
        </div>
      ) : null}
    </div>
  );
}
