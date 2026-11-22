'use client';

import { Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Boton } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Interruptor } from '@/components/bento/Interruptor';
import { Ventana } from '@/components/bento/Ventana';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { borrarCanalDesdeElPanel, cambiarEstadoDeCanalDesdeElPanel } from '../acciones';

const REDONDO = 'grid size-9 place-items-center rounded-full transition-colors disabled:opacity-40';

type Props = { id: string; nombre: string; activo: boolean };

/** Prender o apagar, editar y borrar un tipo de venta. Apagarlo no toca las ventas que ya lo usan. */
export function AccionesDeCanal({ id, nombre, activo }: Props) {
  const router = useRouter();
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const [borrando, setBorrando] = useState(false);
  const alternar = async () => {
    if (await hacer(() => cambiarEstadoDeCanalDesdeElPanel({ id, activo: !activo })))
      router.refresh();
  };
  const borrar = async () => {
    if (!(await hacer(() => borrarCanalDesdeElPanel({ id })))) return;
    setBorrando(false);
    router.refresh();
  };
  return (
    <div className="flex items-center gap-1.5">
      <Interruptor
        prendido={activo}
        cambiar={alternar}
        etiqueta={`Tipo de venta ${nombre} activo`}
        deshabilitado={enviando}
      />
      <Link
        href={`/admin/ventas/canales/${id}`}
        aria-label={`Editar ${nombre}`}
        className={`${REDONDO} text-slate-500 hover:bg-slate-100 hover:text-slate-900`}
      >
        <Pencil size={15} aria-hidden="true" />
      </Link>
      <button
        type="button"
        disabled={enviando}
        aria-label={`Borrar ${nombre}`}
        onClick={() => setBorrando(true)}
        className={`${REDONDO} text-rose-500 hover:bg-rose-50`}
      >
        <Trash2 size={15} aria-hidden="true" />
      </button>
      {mensaje && !borrando ? (
        <span className="max-w-48 text-xs font-semibold text-rose-600">{mensaje}</span>
      ) : null}
      <Ventana
        abierta={borrando}
        cerrar={() => setBorrando(false)}
        titulo="Borrar el tipo de venta"
        icono={Trash2}
        tono="mal"
        rol="alertdialog"
      >
        <div className="space-y-5">
          <p className="text-[15px] text-slate-600">
            ¿Borrar <strong className="text-slate-900">{nombre}</strong>? Solo se puede si nunca se
            usó en una venta; si no, apagalo.
          </p>
          <ErrorDeEnvio mensaje={mensaje} />
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <Boton estilo="cancelar" ancho onClick={() => setBorrando(false)}>
              Cancelar
            </Boton>
            <Boton estilo="peligro" ancho disabled={enviando} onClick={borrar}>
              Borrar
            </Boton>
          </div>
        </div>
      </Ventana>
    </div>
  );
}
