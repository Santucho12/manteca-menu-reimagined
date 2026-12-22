'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import type { DatosDeCompras } from '@/lib/compras/esquemas';
import { adondeIrAlCargar } from '@/lib/compras/nueva';
import { conRespuesta } from '@/lib/formularios/conRespuesta';
import { useUnaVez } from '@/lib/formularios/useUnaVez';
import { esEnCola } from '@/lib/sinConexion/colaDeAcciones';
import { conCola } from '@/lib/sinConexion/conCola';
import { AVISO_EN_COLA } from '@/lib/sinConexion/textosDeLaCola';
import { cargarComprasDesdeElPanel } from '../acciones';

const cargar = conCola('cargarCompras', cargarComprasDesdeElPanel);

/**
 * Manda una vez (cada compra trae su clave: no duplica) y lleva a su ficha o a la lista. Sin
 * internet queda guardada en el equipo y vuelve a Gastos (pedido 248).
 */
export function useCargarCompras() {
  const router = useRouter();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const { enviando, unaVez } = useUnaVez();
  const enviar = (datos: DatosDeCompras) =>
    unaVez(async () => {
      const resultado = await conRespuesta(() => cargar(datos));
      setMensaje(resultado.ok ? null : resultado.mensaje);
      if (!resultado.ok) return;
      if (esEnCola(resultado.datos)) {
        toast.success(AVISO_EN_COLA);
        return router.push('/admin/gastos');
      }
      const { ids } = resultado.datos;
      toast.success(ids.length === 1 ? 'Compra cargada' : `${ids.length} compras cargadas`);
      router.push(adondeIrAlCargar(ids));
    });
  return { mensaje, enviando, enviar };
}
