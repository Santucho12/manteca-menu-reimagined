import { fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import { crearProveedor, type Creado } from './escritura';
import type { DatosDeProveedor } from './esquemas';
import type { DatosDeUnionesNuevas } from './loQueLeCompras';
import { crearUniones } from './uniones';

/**
 * Cargar un proveedor con lo que se le compra, elegido de Materia prima (Santiago, 2026-11-24).
 * Son dos escrituras: si la segunda falla, el proveedor ya quedó y se dice qué faltó.
 */
export async function crearProveedorConLoQueLeCompras(
  cliente: Cliente,
  datos: DatosDeProveedor,
  loQueLeCompras: DatosDeUnionesNuevas,
  confirmar: boolean,
): Promise<Resultado<Creado>> {
  const creado = await crearProveedor(cliente, datos, confirmar);
  if (!creado.ok || creado.datos.estado !== 'creado') return creado;
  if (loQueLeCompras.uniones.length === 0) return creado;
  const unidas = await crearUniones(cliente, creado.datos.id, loQueLeCompras);
  if (unidas.ok) return creado;
  return fallo(`Cargamos el proveedor, pero no lo que le comprás. ${unidas.mensaje}`);
}
