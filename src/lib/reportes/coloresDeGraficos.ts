// Cada reporte con su color, por lo que muestra y no por su puesto: lo que entra en verde, lo que
// sale en rojo, y el resto con un color propio. El azul queda para la marca (pedido 101).
export const COLOR_DE_REPORTE = {
  ventas: '#10b981',
  productos: '#10b981',
  gastos: '#f43f5e',
  gastosPorPeriodo: '#f43f5e',
  categorias: '#8b5cf6',
  tipos: '#f59e0b',
  caja: '#0ea5e9',
} as const;

// Los diez que más vendieron, cada barra en su color (Santiago, 2026-11-28, pedido 154): los
// cinco de las tortas de Cobros y después sus claros, sin repetir.
export const COLORES_DE_LOS_DIEZ = [
  '#8b5cf6',
  '#f97316',
  '#f43f5e',
  '#10b981',
  '#3b82f6',
  '#c4b5fd',
  '#fdba74',
  '#fda4af',
  '#6ee7b7',
  '#93c5fd',
] as const;
