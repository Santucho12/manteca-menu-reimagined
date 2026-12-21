import { centavosDeMonto } from '../gastos/plata';
import { formatearPesos } from '../plata';

/**
 * Un descuento en el cobro (pedido 102): porcentaje (10 es 10 %), monto en pesos o el total final
 * escrito a mano, del que se descuenta la diferencia. Hasta dos decimales (pedido 239).
 */
export type Descuento = { tipo: 'porcentaje' | 'monto' | 'total'; valor: number };

// Con enteros: 7,55 * 100 en punto flotante no da 755 justo.
const centesimos = (valor: number) => Math.round(valor * 100);

/** Cuánto se descuenta del total, en centavos: nunca más que el total. La base hace la misma cuenta. */
export function descuentoEnCentavos(totalCentavos: number, descuento: Descuento | null): number {
  if (!descuento) return 0;
  const valor = centesimos(descuento.valor);
  const centavos =
    descuento.tipo === 'porcentaje'
      ? Math.round((totalCentavos * valor) / 10_000)
      : descuento.tipo === 'total'
        ? totalCentavos - valor
        : valor;
  return Math.min(totalCentavos, Math.max(0, centavos));
}

export type DescuentoConMotivo = Descuento & { motivo: string };
export type DescuentoEscrito = { tipo: Descuento['tipo']; valor: string; motivo: string };

/** Lo que se ve y se manda del descuento, y qué le falta para poder cobrar. */
export type EstadoDelDescuento = {
  /** Se ve apenas el número está bien, aunque falte el motivo. */
  descontadoCentavos: number;
  elegido: DescuentoConMotivo | null;
  falta: string | null;
};

const FALTA_EL_NUMERO = {
  porcentaje: 'Escribí el porcentaje del descuento.',
  monto: 'Escribí el monto del descuento.',
  total: 'Escribí el total final.',
};
const PORCENTAJE = /^\d{1,3}(?:[.,]\d{1,2})?$/;

function porcentajeEscrito(texto: string): number | undefined {
  const valor = PORCENTAJE.test(texto) ? Number(texto.replace(',', '.')) : 0;
  return valor > 0 && valor <= 100 ? valor : undefined;
}

function numeroEscrito({ tipo, valor }: DescuentoEscrito): number | undefined {
  if (tipo === 'porcentaje') return porcentajeEscrito(valor.trim());
  const centavos = centavosDeMonto(valor);
  return centavos === undefined ? undefined : centavos / 100;
}

function numeroQueFalta({ tipo, valor }: DescuentoEscrito): string {
  if (tipo !== 'porcentaje' || valor.trim() === '') return FALTA_EL_NUMERO[tipo];
  return 'El porcentaje va hasta 100, con dos decimales como mucho.';
}

/** Por qué no se aplica ese descuento: se lleva todo, o no baja nada. */
function noSeAplica(tipo: Descuento['tipo'], descontado: number, suma: number): string | null {
  if (descontado >= suma) return 'Con ese descuento no queda nada para cobrar.';
  if (descontado > 0) return null;
  return tipo === 'total'
    ? `El total final tiene que ser menor que ${formatearPesos(suma)}.`
    : 'Con eso no se descuenta nada.';
}

const queFalta = (falta: string): EstadoDelDescuento => ({
  descontadoCentavos: 0,
  elegido: null,
  falta,
});

/** Lo escrito en el cobro: mientras esté abierto y le falte algo, no se puede cobrar (pedido 239). */
export function estadoDelDescuento(
  abierto: boolean,
  escrito: DescuentoEscrito,
  sumaCentavos: number,
): EstadoDelDescuento {
  if (!abierto) return { descontadoCentavos: 0, elegido: null, falta: null };
  const valor = numeroEscrito(escrito);
  if (valor === undefined) return queFalta(numeroQueFalta(escrito));
  const { tipo } = escrito;
  const descontadoCentavos = descuentoEnCentavos(sumaCentavos, { tipo, valor });
  const porQueNo = noSeAplica(tipo, descontadoCentavos, sumaCentavos);
  if (porQueNo) return queFalta(porQueNo);
  const motivo = escrito.motivo.trim();
  if (motivo.length < 3)
    return { ...queFalta('Escribí el motivo del descuento.'), descontadoCentavos };
  return { descontadoCentavos, elegido: { tipo, valor, motivo }, falta: null };
}

/** Al cambiar la forma se borra el número: 10 % no son $10 de total final. */
export const cambiarDescuento = (
  escrito: DescuentoEscrito,
  cambios: Partial<DescuentoEscrito>,
): DescuentoEscrito => ({
  ...escrito,
  ...(cambios.tipo && cambios.tipo !== escrito.tipo ? { valor: '' } : {}),
  ...cambios,
});

/** El descuento de una venta que se corrige: como se hizo y cómo sigue si cambian los productos. */
export type DescuentoGuardado = {
  escrito: DescuentoEscrito;
  siCambiaLaSuma: DescuentoEscrito;
  sumaCentavos: number;
};

const SIN_DESCUENTO: DescuentoEscrito = { tipo: 'porcentaje', valor: '', motivo: '' };

/** Con qué arranca el descuento: un total final fijo dejaría gratis lo que se agrega. */
export function descuentoParaLaSuma(
  guardado: DescuentoGuardado | null,
  sumaCentavos: number,
): DescuentoEscrito {
  if (!guardado) return SIN_DESCUENTO;
  return sumaCentavos === guardado.sumaCentavos ? guardado.escrito : guardado.siCambiaLaSuma;
}
