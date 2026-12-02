import { sinAcentos } from '../panel/sinAcentos';
import { patronDe } from '../proveedores/consultas';
import type { Cliente } from '../supabase/cliente';

// Las comas, los paréntesis y las comillas arman el filtro «or» de la base: se sacan del texto.
const QUE_ROMPE = /[(),"]/g;

const limpio = (texto: string) =>
  sinAcentos(texto).replace(QUE_ROMPE, ' ').replace(/\s+/g, ' ').trim();

/**
 * El filtro del buscador de Pagados (pedido 173): la descripción y el comprobante sin tildes
 * (la columna `busqueda` de la base), o el gasto de uno de los proveedores que coinciden.
 */
export function filtroDeBusqueda(texto: string, proveedores: string[]): string {
  const porTexto = `busqueda.ilike.${patronDe(limpio(texto))}`;
  return proveedores.length ? `${porTexto},proveedor_id.in.(${proveedores.join(',')})` : porTexto;
}

/** Los proveedores del local cuyo nombre coincide con lo buscado. */
export async function proveedoresBuscados(cliente: Cliente, texto: string): Promise<string[]> {
  const { data, error } = await cliente
    .from('proveedores')
    .select('id')
    .ilike('busqueda', patronDe(limpio(texto)))
    .limit(200);
  if (error) throw new Error(`No pudimos buscar los proveedores: ${error.message}`);
  return data.map((proveedor) => proveedor.id);
}

// Con una búsqueda, la lista mira todos los meses; el total del mes y Por categoría siguen en el mes.
export const TODOS_LOS_MESES = { desde: '1900-01-01', hasta: '9999-12-31' };
