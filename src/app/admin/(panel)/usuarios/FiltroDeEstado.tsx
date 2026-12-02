'use client';

import { ListFilter } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  OPCIONES_DE_ESTADO,
  enlaceDeUsuarios,
  filtroDeEstado,
  type FiltroDeEstado as Estado,
} from '@/lib/usuarios/presentacion';
import { cn } from '@/lib/utils';
import { DISPARADOR, LISTA, OPCION } from './estilos';

type Props = { estado: Estado; busqueda: string | null };

/** El estado de las cuentas en una píldora: elegir uno cambia la lista en el momento. */
export function FiltroDeEstado({ estado, busqueda }: Props) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const elegir = (valor: string) =>
    empezar(() =>
      router.push(enlaceDeUsuarios({ busqueda, estado: filtroDeEstado(valor), pagina: 1 })),
    );
  const elegido = estado !== 'todos';
  return (
    <Select value={estado} onValueChange={elegir}>
      <SelectTrigger
        aria-label="Estado"
        aria-busy={pendiente}
        className={cn(
          DISPARADOR,
          'w-auto',
          elegido && 'bg-slate-900 text-white ring-slate-900',
          pendiente && 'opacity-60',
        )}
      >
        <ListFilter size={15} className="shrink-0" aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end" sideOffset={8} className={LISTA}>
        {OPCIONES_DE_ESTADO.map((opcion) => (
          <SelectItem key={opcion.valor} value={opcion.valor} className={OPCION}>
            {opcion.texto}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
