/**
 * Las listas largas de una ficha muestran las primeras 3 y se despliegan con una flecha
 * (Santiago, 2026-11-24).
 */
export const VISIBLES_AL_PRINCIPIO = 3;

export function filasVisibles<T>(filas: T[], abierto: boolean): T[] {
  return abierto ? filas : filas.slice(0, VISIBLES_AL_PRINCIPIO);
}

/** El texto del botón; sin nada escondido, no hay botón. */
export function textoDelDesplegable(total: number, abierto: boolean): string | null {
  if (total <= VISIBLES_AL_PRINCIPIO) return null;
  return abierto ? 'Ver menos' : `Ver todas (${total})`;
}
