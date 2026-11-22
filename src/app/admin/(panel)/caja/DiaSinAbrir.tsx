'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { marcarSinAbrirDesdeElPanel } from './acciones';

type Props = { fecha: string; marcar: boolean };

async function marcarYAvisar(datos: Props) {
  const resultado = await marcarSinAbrirDesdeElPanel(datos);
  if (!resultado.ok) toast.error(resultado.mensaje);
  return resultado;
}

/** "No abrió" marca un día sin cierre; "Deshacer" lo devuelve a pendiente. Solo el admin. */
export function DiaSinAbrir({ fecha, marcar }: Props) {
  const router = useRouter();
  const guardado = useGuardar(marcarYAvisar, () => router.refresh());
  return (
    <Boton
      tamano="chico"
      estilo={marcar ? 'suave' : 'cancelar'}
      disabled={guardado.enviando}
      onClick={() => guardado.enviar({ fecha, marcar })}
    >
      {marcar ? 'No abrió' : 'Deshacer'}
    </Boton>
  );
}
