'use client';

import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';

/** El mismo texto del WhatsApp, al portapapeles: sirve aunque no tenga teléfono (pedido 124). */
export function CopiarPedido({ texto }: { texto: string }) {
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success('Pedido copiado');
    } catch {
      toast.error('No pudimos copiarlo. Probá desde otro navegador.');
    }
  };
  return (
    <Boton estilo="suave" tamano="chico" icono={Copy} onClick={copiar}>
      Copiar
    </Boton>
  );
}
