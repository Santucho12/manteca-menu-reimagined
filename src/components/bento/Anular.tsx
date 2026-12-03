'use client';

import { Ban } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useGuardar } from '@/lib/gastos/useGuardar';
import type { Resultado } from '@/lib/resultado';
import { Boton } from './Botones';
import { Entrada, ErrorDeEnvio } from './Campos';
import { Ventana } from './Ventana';

type Props = {
  id: string;
  anular: (datos: { id: string; motivo: string }) => Promise<Resultado<unknown>>;
  /** Lo que se anula, para el título de la ventana: "Anular la venta". */
  titulo: string;
  /** Lo que dice el botón: "Anular", o cómo se lo llama en esa pantalla. */
  texto?: string;
  confirmar?: string;
  aviso?: string;
  /** Solo el ícono, para una fila. */
  chico?: boolean;
};

/** Nada se borra: se anula con motivo, deja de contar y queda en el historial. */
export function Anular({
  id,
  anular,
  titulo,
  texto = 'Anular',
  confirmar = 'Confirmar anulación',
  aviso,
  chico,
}: Props) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const [motivo, setMotivo] = useState('');
  const guardado = useGuardar(anular, () => {
    setAbierta(false);
    if (aviso) toast.success(aviso);
    router.refresh();
  });
  return (
    <>
      {chico ? (
        <button
          type="button"
          aria-label={texto}
          title={texto}
          onClick={() => setAbierta(true)}
          className="grid size-9 place-items-center rounded-full text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-600 pointer-coarse:size-11"
        >
          <Ban size={16} aria-hidden="true" />
        </button>
      ) : (
        <Boton estilo="peligro" icono={Ban} onClick={() => setAbierta(true)}>
          {texto}
        </Boton>
      )}
      <Ventana
        abierta={abierta}
        cerrar={() => setAbierta(false)}
        titulo={titulo}
        nota="Queda en el historial, con el motivo."
        icono={Ban}
        tono="mal"
      >
        <div className="space-y-5">
          <Entrada
            id="motivo"
            etiqueta="Motivo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <ErrorDeEnvio mensaje={guardado.mensaje} />
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <Boton estilo="cancelar" ancho onClick={() => setAbierta(false)}>
              Cancelar
            </Boton>
            <Boton
              estilo="peligro"
              ancho
              disabled={guardado.enviando}
              onClick={() => guardado.enviar({ id, motivo })}
            >
              {guardado.enviando ? 'Anulando...' : confirmar}
            </Boton>
          </div>
        </div>
      </Ventana>
    </>
  );
}
