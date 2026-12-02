import type { AjustesDeCaja } from '@/lib/caja/ajustes';
import {
  cambiarDiferenciaGrandeDesdeElPanel,
  cambiarHorasDesdeElPanel,
  cambiarToleranciaDesdeElPanel,
} from '../acciones';

/** Un solo Guardar: las horas, después la tolerancia y la diferencia grande, cada una si la anterior salió bien. */
export async function guardarAjustes(datos: AjustesDeCaja) {
  const { mediodia, noche, tolerancia, diferenciaGrande } = datos;
  const horas = await cambiarHorasDesdeElPanel({ mediodia, noche });
  if (!horas.ok) return horas;
  const aceptada = await cambiarToleranciaDesdeElPanel({ tolerancia });
  if (!aceptada.ok) return aceptada;
  return cambiarDiferenciaGrandeDesdeElPanel({ diferenciaGrande });
}
