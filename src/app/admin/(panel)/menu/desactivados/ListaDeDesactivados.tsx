'use client';

import { Cookie, RotateCcw, Tags } from 'lucide-react';
import { Boton } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Ficha, Fila, Filas } from '@/components/bento/Filas';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { reactivarEnElMenu } from '../acciones';

export type Desactivado = {
  tipo: 'categoria' | 'producto';
  id: string;
  nombre: string;
  detalle: string;
};

/** Las categorías y los productos desactivados, cada uno con Reactivar. */
export function ListaDeDesactivados({ lista }: { lista: Desactivado[] }) {
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  if (lista.length === 0) {
    return (
      <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center text-sm text-slate-500 md:mx-7">
        No hay nada desactivado: todo está en uso.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <div className="px-6 md:px-7">
        <ErrorDeEnvio mensaje={mensaje} />
      </div>
      <Filas etiqueta="Desactivados">
        {lista.map((item) => (
          <Fila
            key={item.id}
            ficha={<Ficha icono={item.tipo === 'categoria' ? Tags : Cookie} />}
            titulo={item.nombre}
            detalle={item.detalle}
            acciones={
              <Boton
                tamano="chico"
                icono={RotateCcw}
                disabled={enviando}
                aria-label={`Reactivar ${item.nombre}`}
                onClick={() => hacer(() => reactivarEnElMenu({ tipo: item.tipo, id: item.id }))}
              >
                Reactivar
              </Boton>
            }
          />
        ))}
      </Filas>
    </div>
  );
}
