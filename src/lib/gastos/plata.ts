import { formatearPesos } from '../plata';

// Pesos con puntos de miles bien agrupados (o sin puntos) y hasta dos decimales con coma. Un
// punto suelto como decimal se rechaza: 1234.50 se lee distinto segun quien lo escribe.
const FORMA = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;
const MAXIMO_DE_DIGITOS = 9;

/** Lee un monto escrito a mano y lo pasa a centavos; undefined si no se entiende o es cero. */
export function centavosDeMonto(texto: string): number | undefined {
  const partes = FORMA.exec(texto.trim().replace(/^\$\s*/, ''));
  if (!partes) return undefined;
  const pesos = partes[1]!.replaceAll('.', '');
  if (pesos.length > MAXIMO_DE_DIGITOS) return undefined;
  const total = Number(pesos) * 100 + Number((partes[2] ?? '').padEnd(2, '0'));
  return total > 0 ? total : undefined;
}

/** Un monto como se escribe en el formulario: 12.345,50, o 80 si no tiene centavos. */
export function montoParaEditar(centavos: number): string {
  return formatearPesos(centavos).slice(1).replace(/,00$/, '');
}

/**
 * Lo que se escribe en un campo de monto, con los puntos de miles puestos solos mientras se
 * tipea: 2500000 queda 2.500.000 y 1234,5 queda 1.234,5. Solo deja dígitos y una coma con hasta
 * dos decimales (Santiago, 2026-11-21).
 */
export function conPuntosDeMiles(texto: string): string {
  const [enteros = '', ...resto] = texto.replace(/[^\d,]/g, '').split(',');
  const pesos = enteros.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (resto.length === 0) return pesos;
  return `${pesos},${resto.join('').slice(0, 2)}`;
}
