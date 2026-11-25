/**
 * Al cargar una forma de compra, avisa si el insumo ya tiene una casi igual ("Maple 30" y
 * "Maple de 30"): así no quedan dos presentaciones que son la misma (pedido 114).
 */
function normalizada(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\bde\b/g, ' ')
    .replace(/[^a-z0-9]/g, '');
}

export function mismaPresentacion(una: string, otra: string): boolean {
  return normalizada(una) === normalizada(otra);
}

/** La existente que es casi igual a la nueva, o null. */
export function presentacionParecida(nueva: string, existentes: string[]): string | null {
  if (normalizada(nueva) === '') return null;
  return existentes.find((existente) => mismaPresentacion(nueva, existente)) ?? null;
}
