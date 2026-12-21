import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Cliente } from '../../src/lib/supabase/cliente';
import { crearClienteSinSesion } from '../../src/lib/supabase/sin-sesion';
import { clienteComo } from '../sesiones';
import { borrarVentas, productoParaVender, type ParaVender } from '../ventas-de-prueba';

// ventas_para_editar trae lo guardado de una venta para corregirla (pedido 239). Lo lee quien trabaja
// en el local; el costo, que la caja no ve, no viaja.
type Respuesta = { data: Record<string, unknown>[] | null; error: { code?: string } | null };
type Rpc = (funcion: string, argumentos?: object) => PromiseLike<Respuesta>;
const rpc = (cliente: Cliente): Rpc => cliente.rpc.bind(cliente) as unknown as Rpc;

let producto: ParaVender;
let venta: string;

beforeAll(async () => {
  producto = await productoParaVender();
  const datos = {
    clave: crypto.randomUUID(),
    renglones: [
      {
        producto_id: producto.productoId,
        presentacion_id: producto.presentacionId,
        cantidad: 1,
        precio_centavos: 100_000,
      },
    ],
    pagos: [{ medio: 'efectivo', monto_centavos: 100_000 }],
  };
  const { data, error } = await (
    await clienteComo('caja')
  ).rpc('ventas_guardar_mostrador', {
    datos,
  });
  if (error) throw new Error(error.message);
  venta = (data as { id: string }).id;
}, 30_000);

afterAll(() => borrarVentas([venta], { categoriasDelMenu: [producto.categoriaId] }), 30_000);

const leer = async (cliente: Cliente) =>
  rpc(cliente)('ventas_para_editar', { la_venta: venta }) as Promise<Respuesta>;

describe('leer lo guardado de una venta para corregirla', () => {
  it('lo leen la caja, el encargado y el admin, sin el costo', async () => {
    for (const rol of ['caja', 'encargado', 'admin'] as const) {
      const { data, error } = await leer(await clienteComo(rol));
      expect(error, rol).toBeNull();
      expect(data, rol).toHaveLength(1);
      expect(Object.keys(data![0]!).filter((columna) => columna.includes('costo'))).toEqual([]);
    }
  });

  it('un invitado, una cuenta desactivada y el admin de otro local no ven nada', async () => {
    for (const rol of ['invitado', 'desactivado', 'adminOtroLocal'] as const) {
      expect((await leer(await clienteComo(rol))).data, rol).toEqual([]);
    }
  });

  it('sin sesión se rechaza', async () => {
    expect((await leer(crearClienteSinSesion())).error?.code).toBe('42501');
  });
});
