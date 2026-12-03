'use client';

import { Ban } from 'lucide-react';
import { Tooltip as Primitivas } from 'radix-ui';
import { useState } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { porQueNoSePagaTodavia } from '@/lib/gastos/montoDeCompra';
import type { ItemPorPagar } from '@/lib/gastos/porPagar';

/**
 * El botón bloqueado de un fijo sin vencer. No va con `disabled`, que no deja ver la explicación;
 * tocarlo solo la abre, porque en el celular no hay mouse que pasarle por encima.
 */
export function NoSePagaTodavia({ item }: { item: ItemPorPagar }) {
  const [abierta, setAbierta] = useState(false);
  const motivo = porQueNoSePagaTodavia(item);
  return (
    <Tooltip open={abierta} onOpenChange={setAbierta} delayDuration={100}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-disabled="true"
          aria-label="No se paga todavía"
          onClick={(evento) => {
            evento.preventDefault();
            setAbierta(true);
          }}
          className="grid size-9 shrink-0 cursor-not-allowed place-items-center rounded-full text-slate-300 pointer-coarse:size-11"
        >
          <Ban size={16} aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <Primitivas.Portal>
        <TooltipContent className="max-w-64 text-center text-xs leading-relaxed">
          {motivo}
        </TooltipContent>
      </Primitivas.Portal>
    </Tooltip>
  );
}
