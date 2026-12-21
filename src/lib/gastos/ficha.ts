import { fechaParaMostrar } from './pantalla';

type GastoDeLaFicha = { fecha: string; anulado: boolean; es_nota_de_credito: boolean };
export type TextosDeLaFicha = {
  titulo: string;
  subtitulo: string;
  anular: { titulo: string; aviso: string };
};

// Una nota de crédito no se corrige: se anula y se carga la correcta (pedido 238).
function deLaNota(dia: string, anulada: boolean): TextosDeLaFicha {
  return {
    titulo: `Nota de crédito del ${dia}`,
    subtitulo: anulada
      ? 'Anulada: ya no es saldo a favor.'
      : 'Saldo a favor del proveedor. Si está mal, anulala y cargá la correcta.',
    anular: { titulo: 'Anular la nota de crédito', aviso: 'Nota de crédito anulada' },
  };
}

/** Qué pasa al anular el pago de algo que estaba por pagar: el de una compra la anula entera. */
export const siLoAnulas = (deCompra: boolean) =>
  deCompra
    ? 'Si lo anulás, se anula la compra entera, con lo que vino.'
    : 'Si lo anulás, vuelve a Próximos pagos.';

/** El título, la línea de abajo y la ventana de Anular de la ficha de un gasto. */
export function textosDeLaFicha(gasto: GastoDeLaFicha, conLoQueVino: boolean): TextosDeLaFicha {
  const dia = fechaParaMostrar(gasto.fecha);
  if (gasto.es_nota_de_credito) return deLaNota(dia, gasto.anulado);
  return {
    titulo: `Gasto del ${dia}`,
    subtitulo: gasto.anulado
      ? 'Anulado: no cuenta en los totales.'
      : 'Corregilo o anulalo con un motivo.',
    anular: {
      titulo: conLoQueVino ? 'Anular el gasto y lo que vino' : 'Anular el gasto',
      aviso: 'Gasto anulado',
    },
  };
}
