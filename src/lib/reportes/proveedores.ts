import { parteDelTotal } from './ventas';

/** Lo que devuelve reporte_gastos_por_proveedor. */
export type ProveedorLeido = {
  proveedor_id: string | null;
  proveedor: string;
  gastos: number;
  monto_centavos: number;
};

/** Cada proveedor con su parte de los gastos, en el orden de la base. */
export function proveedoresDelReporte(filas: ProveedorLeido[]) {
  const total = filas.reduce((s, f) => s + f.monto_centavos, 0);
  return filas.map((f) => ({
    clave: f.proveedor_id ?? 'sin-proveedor',
    nombre: f.proveedor,
    gastos: f.gastos,
    montoCentavos: f.monto_centavos,
    parte: parteDelTotal(f.monto_centavos, total),
  }));
}
