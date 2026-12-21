import { formatearPesos } from '../plata';

export type RenglonDeVenta = {
  cantidad: number;
  descripcion: string | null;
  subtotal_centavos?: number;
};

const queYCuanto = (r: RenglonDeVenta) =>
  `${String(Number(r.cantidad)).replace('.', ',')} × ${r.descripcion ?? 'Producto'}`;

function conSuPrecio(r: RenglonDeVenta): string {
  const cantidad = Number(r.cantidad);
  if (!cantidad || r.subtotal_centavos === undefined) return queYCuanto(r);
  return `${queYCuanto(r)} a ${formatearPesos(Math.round(r.subtotal_centavos / cantidad))}`;
}

const lista = (renglones: RenglonDeVenta[], texto: (r: RenglonDeVenta) => string) =>
  renglones.map(texto).join(', ');

/**
 * Lo que llevaba una venta antes y después de editarla: qué y cuánto. Si así se lee igual, lo que
 * cambió es el precio, y entonces lo dice (pedido 243).
 */
export function textosDeRenglones(
  antes: RenglonDeVenta[],
  despues: RenglonDeVenta[],
): { antes: string; despues: string } {
  const igual = lista(antes, queYCuanto) === lista(despues, queYCuanto);
  const texto = igual ? conSuPrecio : queYCuanto;
  return { antes: lista(antes, texto), despues: lista(despues, texto) };
}
