'use client';

import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Trash2, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Boton } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Ventana } from '@/components/bento/Ventana';
import { PREGUNTA_DE_DESACTIVAR } from '@/lib/menu/pantalla';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { cn } from '@/lib/utils';
import { cambiarVisibilidadEnElMenu, desactivarEnElMenu, moverEnElMenu } from './acciones';

// Encima del enlace que cubre la fila: el toque en un botón no abre el producto.
const BOTON =
  'relative z-10 grid size-8 place-items-center rounded-full text-slate-500 transition-all active:scale-95 disabled:opacity-40 pointer-coarse:size-11';
const TONOS = {
  neutro: 'hover:bg-slate-100 hover:text-slate-900',
  azul: 'hover:bg-blue-50 hover:text-blue-700',
  rojo: 'hover:bg-rose-50 hover:text-rose-600',
};

type PropsDeBoton = {
  icono: LucideIcon;
  etiqueta: string;
  tono?: keyof typeof TONOS;
  deshabilitado: boolean;
  alTocar: () => void;
};

function BotonRedondo({
  icono: Icono,
  etiqueta,
  tono = 'neutro',
  deshabilitado,
  alTocar,
}: PropsDeBoton) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      disabled={deshabilitado}
      onClick={alTocar}
      className={cn(BOTON, TONOS[tono])}
    >
      <Icono size={15} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}

type Props = {
  tipo: 'categoria' | 'producto';
  id: string;
  nombre: string;
  visible: boolean;
  editar: string;
};

/** Subir, bajar, mostrar u ocultar, editar y desactivar una categoría o un producto. */
export function AccionesDelMenu({ tipo, id, nombre, visible, editar }: Props) {
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const [confirmando, setConfirmando] = useState(false);
  // La ventana se arma la primera vez que se pide: hay muchas filas y casi ninguna la abre.
  const [pedida, setPedida] = useState(false);
  const mover = (direccion: 'arriba' | 'abajo') =>
    hacer(() => moverEnElMenu({ tipo, id, direccion }));
  const alternar = () => hacer(() => cambiarVisibilidadEnElMenu({ tipo, id, mostrar: !visible }));
  async function desactivar() {
    if (await hacer(() => desactivarEnElMenu({ tipo, id }))) setConfirmando(false);
  }
  return (
    <div className="relative z-10 space-y-1.5">
      <div className="flex items-center justify-center gap-0.5">
        <BotonRedondo
          icono={ArrowUp}
          etiqueta={`Subir ${nombre}`}
          deshabilitado={enviando}
          alTocar={() => mover('arriba')}
        />
        <BotonRedondo
          icono={ArrowDown}
          etiqueta={`Bajar ${nombre}`}
          deshabilitado={enviando}
          alTocar={() => mover('abajo')}
        />
        <BotonRedondo
          icono={visible ? EyeOff : Eye}
          etiqueta={`${visible ? 'Ocultar' : 'Mostrar'} ${nombre}`}
          deshabilitado={enviando}
          alTocar={alternar}
        />
        <Link
          href={editar}
          aria-label={`Editar ${nombre}`}
          title={`Editar ${nombre}`}
          className={cn(BOTON, TONOS.azul)}
        >
          <Pencil size={15} strokeWidth={2.2} aria-hidden="true" />
        </Link>
        <BotonRedondo
          icono={Trash2}
          etiqueta={`Desactivar ${nombre}`}
          tono="rojo"
          deshabilitado={enviando}
          alTocar={() => {
            setPedida(true);
            setConfirmando(true);
          }}
        />
      </div>
      {confirmando ? null : <ErrorDeEnvio mensaje={mensaje} />}
      {pedida ? (
        <Ventana
          abierta={confirmando}
          cerrar={() => setConfirmando(false)}
          titulo={`Desactivar ${nombre}`}
          icono={Trash2}
          tono="mal"
          rol="alertdialog"
        >
          <div className="space-y-5">
            <p className="text-sm text-slate-600">{PREGUNTA_DE_DESACTIVAR(nombre)}</p>
            <ErrorDeEnvio mensaje={mensaje} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Boton onClick={() => setConfirmando(false)}>Volver</Boton>
              <Boton estilo="peligro" icono={Trash2} disabled={enviando} onClick={desactivar}>
                Desactivar
              </Boton>
            </div>
          </div>
        </Ventana>
      ) : null}
    </div>
  );
}
