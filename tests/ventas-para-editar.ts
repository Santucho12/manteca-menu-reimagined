import type { Json } from '../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from './clientes';
import { clienteComo } from './sesiones';
import { ventaDe } from './ventas-de-prueba';

type Rol = 'admin' | 'caja' | 'encargado';
export type RenglonMandado = Record<string, Json>;

/** Cada renglón guardado como lo manda el editor: con su id, su cantidad y su precio. */
export async function comoEstaba(venta: string): Promise<RenglonMandado[]> {
  const { renglones } = await ventaDe(venta);
  return renglones.map((r) => ({
    renglon_id: r.id as string,
    ...(r.surtida ? { surtida: true } : { producto_id: r.producto_id as string }),
    presentacion_id: r.presentacion_id as string,
    cantidad: r.cantidad as number,
    precio_centavos: r.precio_unitario_centavos as number,
  }));
}

/** Guarda la venta editada y devuelve el código con que la base la rechazó, o null. */
export async function editarEnLaBase(
  venta: string,
  renglones: RenglonMandado[],
  totalCentavos: number,
  resto: Record<string, Json> = {},
  rol: Rol = 'admin',
): Promise<string | null> {
  const datos = {
    renglones,
    pagos: [{ medio: 'debito', monto_centavos: totalCentavos }],
    ...resto,
  };
  const { error } = await (
    await clienteComo(rol)
  ).rpc('ventas_editar', { la_venta: venta, datos, el_motivo: 'Se cobró con débito' });
  return error?.code ?? null;
}

/** Un precio del menú, cambiado después de vender. */
export async function cambiarElMenu(presentacion: string, centavos: number) {
  const { error } = await clienteSecretoDePruebas()
    .from('precios')
    .update({ monto_centavos: centavos })
    .eq('presentacion_id', presentacion);
  if (error) throw new Error(`No pude cambiar el precio: ${error.message}`);
}
