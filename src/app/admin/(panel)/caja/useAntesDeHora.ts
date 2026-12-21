import { useState } from 'react';
import { avisoAntesDeHora } from '@/lib/caja/cierreACargar';
import type { DatosDeCierre } from '@/lib/caja/esquemas';
import type { EstadoDelTurno } from '@/lib/caja/turnos';

/**
 * Cerrar la noche de hoy antes de su hora pregunta primero: desde ahí nadie vende hasta mañana, y
 * solo el encargado o el admin lo deshacen (pedido 240).
 */
export function useAntesDeHora(
  mostrador: EstadoDelTurno | undefined,
  guardar: (datos: DatosDeCierre) => void,
) {
  const [aviso, setAviso] = useState<string | null>(null);
  const enviar = (datos: DatosDeCierre) => {
    const falta = mostrador ? avisoAntesDeHora(datos, mostrador, new Date()) : null;
    if (falta) setAviso(falta);
    else guardar(datos);
  };
  const confirmar = (datos: DatosDeCierre) => {
    setAviso(null);
    guardar(datos);
  };
  return { aviso, enviar, confirmar, volver: () => setAviso(null) };
}
