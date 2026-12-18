import {
  FALTA_QUE_PASO,
  ID_DE_LA_DIFERENCIA,
  faltaElegirQuePaso,
  type DiferenciaElegida,
} from '@/lib/compras/diferencia';
import { bajarSuaveHasta } from '@/lib/panel/scrollSuave';

/**
 * Con diferencia y sin decir qué pasó no se guarda: la pantalla baja hasta «La diferencia» y la
 * marca en rojo, para que se vea qué falta (Santiago, 2026-11-30, pedido 196). Dice si se guarda.
 */
export function pedirLaDiferencia(
  elegida: DiferenciaElegida,
  saldo: number,
  deCaja: boolean,
  marcar: (mensaje: string) => void,
  pagada = true,
): boolean {
  if (!faltaElegirQuePaso(elegida, saldo, deCaja, pagada)) return true;
  marcar(FALTA_QUE_PASO);
  bajarSuaveHasta(ID_DE_LA_DIFERENCIA);
  return false;
}
