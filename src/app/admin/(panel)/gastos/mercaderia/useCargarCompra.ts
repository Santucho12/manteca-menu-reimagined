'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { enlaceDeLaCompra } from '@/lib/compras/destino';
import { useUnaVez } from '@/lib/formularios/useUnaVez';
import type { Resultado } from '@/lib/resultado';

type Guardar = (datos: unknown) => Promise<Resultado<{ id: string }>>;

/** Manda una vez, con la clave de esta carga (no duplica), y lleva a donde se ve lo que quedó: su gasto o el proveedor. */
export function useCargarCompra(guardar: Guardar) {
  const router = useRouter();
  const [clave] = useState(() => crypto.randomUUID());
  const [mensaje, setMensaje] = useState<string | null>(null);
  const { enviando, unaVez } = useUnaVez();
  const enviar = (datos: object) =>
    unaVez(async () => {
      const resultado = await guardar({ ...datos, clave });
      setMensaje(resultado.ok ? null : resultado.mensaje);
      if (resultado.ok) router.push(enlaceDeLaCompra(resultado.datos.id));
    });
  return { mensaje, enviando, enviar };
}
