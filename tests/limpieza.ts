import type { Database } from '../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from './clientes';

type Tabla = keyof Database['public']['Tables'];

// Los ids van en la dirección del pedido, que tiene un largo máximo: de a cien entran siempre.
const POR_VEZ = 100;
const INTENTOS = 3;
// Algo que todavía la usa, un permiso o una regla: probar de nuevo da lo mismo. Lo demás es la base
// saturada, que corta lo que tarda.
const NO_VA_A_PODER = /^(23|42|P0)/;

async function borrarEstas(tabla: Tabla, columna: string, valores: string[]): Promise<void> {
  for (let intento = 1; ; intento += 1) {
    const borrar = clienteSecretoDePruebas().from(tabla).delete();
    const { error } = await borrar.in(columna as never, valores as never);
    if (!error) return;
    if (intento === INTENTOS || NO_VA_A_PODER.test(error.code))
      throw new Error(`No pude limpiar ${tabla}: ${error.message}`);
  }
}

/** Borra estas filas y, si la base no deja, avisa: callado, los restos se juntaban en la base. */
export async function borrarFilas(tabla: Tabla, columna: string, valores: string[]): Promise<void> {
  for (let desde = 0; desde < valores.length; desde += POR_VEZ) {
    await borrarEstas(tabla, columna, valores.slice(desde, desde + POR_VEZ));
  }
}
