/**
 * Las listas largas de una ficha muestran las primeras 3 y se despliegan con una flecha
 * (Santiago, 2026-11-24).
 */
export const VISIBLES_AL_PRINCIPIO = 3;

/** Las tablas de Gastos (Próximos pagos y Pagados) muestran las primeras 8 (Santiago, 2026-11-29). */
export const VISIBLES_EN_LAS_TABLAS = 8;

export function filasVisibles<T>(
  filas: T[],
  abierto: boolean,
  visibles = VISIBLES_AL_PRINCIPIO,
): T[] {
  return abierto ? filas : filas.slice(0, visibles);
}

/** El texto del botón; sin nada escondido, no hay botón. */
export function textoDelDesplegable(total: number, abierto: boolean): string | null {
  if (total <= VISIBLES_AL_PRINCIPIO) return null;
  return abierto ? 'Ver menos' : `Ver todas (${total})`;
}

/** El botón de Ver más: dice cuántas filas quedan escondidas (pedidos 175 y 176). */
export function textoDeVerMas(
  total: number,
  abierto: boolean,
  visibles = VISIBLES_AL_PRINCIPIO,
): string | null {
  if (total <= visibles) return null;
  return abierto ? 'Ver menos' : `Ver ${total - visibles} más`;
}

/** Se ve todo, y lo que va al pie: con la lista abierta o sin nada escondido (pedido 176). */
export function muestraTodo(
  total: number,
  abierto: boolean,
  visibles = VISIBLES_AL_PRINCIPIO,
): boolean {
  return abierto || total <= visibles;
}
