import { conPuntosDeMiles } from '../gastos/plata';

const MAXIMO = 99_999;

/** El peso escrito, en gramos; null mientras no haya uno que se pueda vender. */
export function gramosEscritos(texto: string): number | null {
  const gramos = Number(texto.replace(/\D/g, ''));
  return gramos >= 1 && gramos <= MAXIMO ? gramos : null;
}

/** El peso con un paso más o menos, listo para el campo. */
export function pasoDePeso(texto: string, paso: number): string {
  const gramos = (gramosEscritos(texto) ?? 0) + paso;
  return conPuntosDeMiles(String(Math.min(MAXIMO, Math.max(1, gramos))));
}
