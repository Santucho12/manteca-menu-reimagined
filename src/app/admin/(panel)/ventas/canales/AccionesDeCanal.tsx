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
import {
  borrarCanalDesdeElPanel,
  cambiarControlDeCanalDesdeElPanel,
  cambiarEstadoDeCanalDesdeElPanel,
} from '../acciones';

const REDONDO =
  'grid size-9 place-items-center rounded-full transition-colors disabled:opacity-40 pointer-coarse:size-11';

type Props = {
  id: string;
  nombre: string;
  activo: boolean;
  deSistema: boolean;
  seControla: boolean;
};

/** Pide, o no, lo facturado de este tipo al cerrar la caja. No toca los cierres ya guardados. */
function ControlDelCierre(props: { id: string; nombre: string; seControla: boolean }) {
  const { id, nombre, seControla } = props;
  const router = useRouter();
  const { enviando, hacer } = useAccionDelMenu();
  const controlar = async () => {
    if (await hacer(() => cambiarControlDeCanalDesdeElPanel({ id, seControla: !seControla })))
      router.refresh();
  };
  return (
    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
      Se controla
      <Interruptor
        prendido={seControla}
        cambiar={controlar}
        etiqueta={`Tipo de venta ${nombre}: se controla en el cierre`}
        deshabilitado={enviando}
      />
    </span>
  );
}

/** Prender o apagar, editar y borrar un tipo de venta. Apagarlo no toca las ventas que ya lo usan. */
export function AccionesDeCanal({ id, nombre, activo, deSistema, seControla }: Props) {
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
      {deSistema ? null : <ControlDelCierre id={id} nombre={nombre} seControla={seControla} />}
      <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        Se ofrece
        <Interruptor
          prendido={activo}
          cambiar={alternar}
          etiqueta={`Tipo de venta ${nombre} activo`}
          deshabilitado={enviando}
        />
      </span>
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
