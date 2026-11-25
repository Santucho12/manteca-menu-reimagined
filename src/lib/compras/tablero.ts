import type { FilaDeCompra } from './consultas';

export type CifrasDeCompras = {
  recibidoCentavos: number;
  recibidas: number;
  porPagarCentavos: number;
  porPagar: number;
  /** Los pedidos que todavía no llegaron. */
  pedidas: number;
};

const suma = (filas: FilaDeCompra[]) => filas.reduce((t, f) => t + f.total_centavos, 0);

/** Los números de arriba de Compras, del período elegido. Lo anulado no cuenta. */
export function cifrasDeCompras(filas: FilaDeCompra[]): CifrasDeCompras {
  const vigentes = filas.filter((f) => !f.anulado);
  const recibidas = vigentes.filter((f) => f.estado === 'recibida');
  const porPagar = recibidas.filter((f) => !f.pagada && f.vencimiento !== null);
  return {
    recibidoCentavos: suma(recibidas),
    recibidas: recibidas.length,
    porPagarCentavos: suma(porPagar),
    porPagar: porPagar.length,
    pedidas: vigentes.filter((f) => f.estado === 'pedida').length,
  };
}
