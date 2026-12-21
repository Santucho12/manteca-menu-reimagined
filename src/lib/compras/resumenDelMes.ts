type CompraDelMes = {
  proveedor: string;
  total_centavos: number;
  anulado: boolean;
  pagada: boolean;
  vencimiento: string | null;
  /** Por pagar, lo que se debe: con una nota de crédito es la factura, no lo que vino. */
  debeCentavos: number;
  /** Lo que falta de una compra pagada en parte (pedido 237). */
  faltan: { montoCentavos: number; vencimiento: string }[];
};

const vigentes = <T extends CompraDelMes>(compras: T[]) => compras.filter((c) => !c.anulado);
const sumar = (compras: CompraDelMes[]) => compras.reduce((s, c) => s + c.total_centavos, 0);
const sumarDeudas = (compras: CompraDelMes[]) => compras.reduce((s, c) => s + c.debeCentavos, 0);
const debe = (c: CompraDelMes) => !c.pagada && c.vencimiento !== null;
const sumarFaltas = (faltan: CompraDelMes['faltan']) =>
  faltan.reduce((s, f) => s + f.montoCentavos, 0);

/**
 * Los números de arriba de Compras (pedido 200): lo anulado no suma. Lo que falta de una pagada en
 * parte se debe, como en Próximos pagos: va a Por pagar, o a Vencido si venció (pedido 237).
 */
export function resumenDelMes(compras: CompraDelMes[], hoy: string) {
  const validas = vigentes(compras);
  const porPagar = validas.filter(debe);
  const pagadas = validas.filter((c) => !debe(c));
  const faltan = pagadas.flatMap((c) => c.faltan);
  return {
    compradoCentavos: sumar(validas),
    pagadoCentavos: sumar(pagadas) - sumarFaltas(faltan),
    porPagarCentavos: sumarDeudas(porPagar) + sumarFaltas(faltan),
    vencidoCentavos:
      sumarDeudas(porPagar.filter((c) => c.vencimiento! < hoy)) +
      sumarFaltas(faltan.filter((f) => f.vencimiento < hoy)),
    cantidad: validas.length,
  };
}

export type ResumenDeCompras = ReturnType<typeof resumenDelMes>;
