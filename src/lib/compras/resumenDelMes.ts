type CompraDelMes = {
  proveedor: string;
  total_centavos: number;
  anulado: boolean;
  pagada: boolean;
  vencimiento: string | null;
};

const vigentes = <T extends CompraDelMes>(compras: T[]) => compras.filter((c) => !c.anulado);
const sumar = (compras: CompraDelMes[]) => compras.reduce((s, c) => s + c.total_centavos, 0);
const debe = (c: CompraDelMes) => !c.pagada && c.vencimiento !== null;

/** Los números de arriba de Compras (pedido 200): lo anulado no suma. */
export function resumenDelMes(compras: CompraDelMes[], hoy: string) {
  const validas = vigentes(compras);
  const porPagar = validas.filter(debe);
  return {
    compradoCentavos: sumar(validas),
    pagadoCentavos: sumar(validas.filter((c) => !debe(c))),
    porPagarCentavos: sumar(porPagar),
    vencidoCentavos: sumar(porPagar.filter((c) => c.vencimiento! < hoy)),
    cantidad: validas.length,
  };
}

export type ResumenDeCompras = ReturnType<typeof resumenDelMes>;
