'use client';

import { Reorder, useDragControls } from 'framer-motion';
import { GripVertical } from 'lucide-react';
import Link from 'next/link';
import { useState, type KeyboardEvent } from 'react';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Chip } from '@/components/bento/Pildoras';
import { TONOS } from '@/components/bento/tonos';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { tonoDelTipo } from '@/lib/panel/tonosDeLaRegla';
import { cn } from '@/lib/utils';
import { moverEnLista } from '@/lib/ventas/orden';
import { ordenarCanalesDesdeElPanel } from '../acciones';
import { AccionesDeCanal } from './AccionesDeCanal';

type Canal = {
  id: string;
  nombre: string;
  activo: boolean;
  deSistema: boolean;
  seControla: boolean;
};
type PropsDeFila = {
  canal: Canal;
  nombres: string[];
  mover: (paso: -1 | 1) => void;
  soltar: () => void;
};

/** Una fila: se arrastra solo desde la manija, así el nombre y los botones siguen andando. */
function Fila({ canal, nombres, mover, soltar }: PropsDeFila) {
  const controles = useDragControls();
  const tono = TONOS[canal.activo ? tonoDelTipo(canal.nombre, nombres) : 'apagado'];
  const conTeclado = (evento: KeyboardEvent) => {
    if (evento.key === 'ArrowUp') mover(-1);
    else if (evento.key === 'ArrowDown') mover(1);
    else return;
    evento.preventDefault();
  };
  return (
    <Reorder.Item
      value={canal}
      dragListener={false}
      dragControls={controles}
      onDragEnd={soltar}
      // En el celular los botones bajan de renglón y el nombre se lee entero (pedido 206).
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[20px] bg-white px-2 py-2.5 transition-shadow hover:bg-slate-50 data-[dragging]:shadow-xl"
    >
      <button
        type="button"
        aria-label={`Mover ${canal.nombre}`}
        title="Arrastrá para ordenar, o usá las flechas"
        onPointerDown={(e) => controles.start(e)}
        onKeyDown={conTeclado}
        className="grid size-9 pointer-coarse:size-11 cursor-grab touch-none place-items-center rounded-full text-slate-300 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
      >
        <GripVertical size={18} aria-hidden="true" />
      </button>
      <span className={cn('size-3 shrink-0 rounded-full', tono.punto)} aria-hidden="true" />
      <div
        className={cn(
          'flex min-w-0 flex-1 basis-40 items-center gap-2',
          !canal.activo && 'opacity-60',
        )}
      >
        <Link
          href={`/admin/ventas/canales/${canal.id}`}
          className="min-w-0 text-[15px] font-semibold wrap-break-word text-slate-900 hover:underline"
        >
          {canal.nombre}
        </Link>
        {canal.activo ? null : <Chip>Apagado</Chip>}
      </div>
      <div className="ml-auto">
        <AccionesDeCanal
          id={canal.id}
          nombre={canal.nombre}
          activo={canal.activo}
          deSistema={canal.deSistema}
          seControla={canal.seControla}
        />
      </div>
    </Reorder.Item>
  );
}

/** Los tipos de venta en el orden de Vender: se arrastran desde la manija y el orden se guarda solo. */
export function ListaOrdenable({ canales }: { canales: Canal[] }) {
  const [lista, setLista] = useState(canales);
  // Si la página trae otros tipos (se sumó o se borró uno), la lista se vuelve a armar.
  const [recibidos, setRecibidos] = useState(canales);
  if (recibidos !== canales) {
    setRecibidos(canales);
    setLista(canales);
  }
  const { mensaje, hacer } = useAccionDelMenu();
  const guardar = (orden: Canal[]) =>
    hacer(() => ordenarCanalesDesdeElPanel({ ids: orden.map((c) => c.id) }));
  const mover = (indice: number, paso: -1 | 1) => {
    const nueva = moverEnLista(lista, indice, paso);
    setLista(nueva);
    if (nueva !== lista) void guardar(nueva);
  };
  const nombres = lista.filter((c) => c.activo).map((c) => c.nombre);
  return (
    <div className="space-y-3 px-3 md:px-4">
      <Reorder.Group
        axis="y"
        values={lista}
        onReorder={setLista}
        aria-label="Tipos de venta"
        className="space-y-1"
      >
        {lista.map((canal, indice) => (
          <Fila
            key={canal.id}
            canal={canal}
            nombres={nombres}
            mover={(paso) => mover(indice, paso)}
            soltar={() => void guardar(lista)}
          />
        ))}
      </Reorder.Group>
      <ErrorDeEnvio mensaje={mensaje} />
    </div>
  );
}
