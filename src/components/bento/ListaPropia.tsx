'use client';

import { LISTA_DE_OPCIONES, OPCION_DE_LISTA } from '@/components/panel/estilos';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { atributosDeError } from '@/lib/formularios/accesibilidad';
import { cn } from '@/lib/utils';
import { CAJA, Envoltura } from './Campos';

const DISPARADOR = cn(
  CAJA,
  'flex h-12 cursor-pointer items-center justify-between gap-2 border-none text-left shadow-none focus:ring-offset-0 data-[state=open]:bg-white data-[state=open]:ring-2 data-[state=open]:ring-slate-900 [&>span]:truncate',
);
// La lista no admite una opción de valor vacío: viaja con esta marca.
const VACIO = 'sin-elegir';

type Props = {
  id: string;
  etiqueta: string;
  /** La primera, de valor vacío, es lo que se lee antes de elegir. */
  opciones: { valor: string; texto: string }[];
  valor: string | undefined;
  alCambiar: (valor: string) => void;
  error?: string | undefined;
  sePuedeVaciar?: boolean;
};

/** Un desplegable con la lista del panel en lugar de la del navegador (pedido 183). */
export function ListaPropia({ id, etiqueta, opciones, valor, alCambiar, ...resto }: Props) {
  const { error, sePuedeVaciar } = resto;
  const [vacia, ...elegibles] = opciones;
  const lista = sePuedeVaciar && vacia ? [{ ...vacia, valor: VACIO }, ...elegibles] : elegibles;
  return (
    <Envoltura id={id} etiqueta={etiqueta} {...(error ? { error } : {})}>
      <Select value={valor ?? ''} onValueChange={(v) => alCambiar(v === VACIO ? '' : v)}>
        <SelectTrigger id={id} {...atributosDeError(id, error)} className={DISPARADOR}>
          <SelectValue placeholder={vacia?.texto} />
        </SelectTrigger>
        <SelectContent
          align="start"
          sideOffset={6}
          // Por encima de la ventana, que va en 100.
          className={cn(LISTA_DE_OPCIONES, 'z-[110] w-[var(--radix-select-trigger-width)]')}
        >
          {lista.map((o) => (
            <SelectItem key={o.valor} value={o.valor} className={cn(OPCION_DE_LISTA, 'pl-8')}>
              {o.texto}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Envoltura>
  );
}
