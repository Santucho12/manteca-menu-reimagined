import { formatearPesosEnteros } from '../plata';

type Precios = { montoCentavos: number; nuevoCentavos: number };

/** Cuánto cambia un precio con el aumento, con su signo: bajar no es lo mismo que subir. */
export function diferenciaDeAumento({ montoCentavos, nuevoCentavos }: Precios) {
  const cambio = nuevoCentavos - montoCentavos;
  const texto = `${cambio > 0 ? '+' : ''}${formatearPesosEnteros(cambio)}`;
  const tono = cambio > 0 ? 'bien' : cambio < 0 ? 'azul' : 'apagado';
  return { texto, tono } as const;
}
