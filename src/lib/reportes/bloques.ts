import { esFechaValida } from '../gastos/vencimientos';
import { unValor } from '../usuarios/presentacion';
import type { ParametrosDeReporte } from './periodos';

/** Cuántas filas muestra un bloque que no es la tabla principal, antes de «Ver todos». */
export const PRIMERAS = 10;

/** Las primeras filas de un bloque y cuántas quedan escondidas; abierto, todas. */
export function filasDelBloque<T>(filas: T[], abierto: boolean) {
  if (abierto) return { filas, escondidas: 0 };
  return { filas: filas.slice(0, PRIMERAS), escondidas: Math.max(0, filas.length - PRIMERAS) };
}

// Los reportes que se juntaron en un apartado (pedido 129) y a dónde van.
const NUEVAS: Record<string, { ruta: string; vista?: string }> = {
  // Productos arranca por categoría (pedido 157): Ganancia por producto lleva a la vista por producto.
  ganancia: { ruta: '/admin/reportes/productos', vista: 'productos' },
  categorias: { ruta: '/admin/reportes/productos' },
  tipos: { ruta: '/admin/reportes/cobros' },
  'gastos-por-periodo': { ruta: '/admin/reportes/gastos' },
};

/** La dirección del apartado de un reporte que se fue, con el mismo período. */
export function rutaNueva(vieja: keyof typeof NUEVAS, parametros: ParametrosDeReporte): string {
  const { ruta, vista } = NUEVAS[vieja]!;
  const nuevos = new URLSearchParams();
  for (const clave of ['desde', 'hasta'] as const) {
    const valor = unValor(parametros[clave]);
    if (valor && esFechaValida(valor)) nuevos.set(clave, valor);
  }
  if (vista) nuevos.set('vista', vista);
  const texto = nuevos.toString();
  return texto ? `${ruta}?${texto}` : ruta;
}
