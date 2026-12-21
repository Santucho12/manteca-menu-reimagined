import { afterAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { idDeCuentaDePrueba, registrosDe } from '../consultas-de-prueba';
import { borrarCuentaTemporal, crearCuentaTemporal } from '../cuentas-temporales';
import { borrarMenuDePrueba } from '../menu-de-prueba';
import { sembrarVentaConRenglones } from '../reportes-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, productoParaVender } from '../ventas-de-prueba';

const HOY = diaEnArgentina(new Date());

describe('auditoria', () => {
  it('un cambio queda con el valor anterior, el nuevo y quien lo hizo', async () => {
    const cuenta = await crearCuentaTemporal({ rol: 'caja' });
    const admin = await idDeCuentaDePrueba('admin');
    try {
      await (
        await clienteComo('admin')
      )
        .from('perfiles')
        .update({ rol: 'admin' })
        .eq('id', cuenta.id);
      // Sin la fecha de actualizacion ni la columna calculada: solo lo que cambio.
      expect(await registrosDe(cuenta.id)).toContainEqual({
        accion: 'cambio',
        usuario_id: admin,
        antes: { rol: 'caja' },
        despues: { rol: 'admin' },
      });
    } finally {
      await borrarCuentaTemporal(cuenta.id);
    }
  });

  it('desactivar y reactivar quedan como tales', async () => {
    const cuenta = await crearCuentaTemporal({ rol: 'caja' });
    try {
      const admin = await clienteComo('admin');
      await admin.from('perfiles').update({ activo: false }).eq('id', cuenta.id);
      await admin.from('perfiles').update({ activo: true }).eq('id', cuenta.id);
      const acciones = (await registrosDe(cuenta.id)).map((registro) => registro.accion);
      expect(acciones.slice(-2)).toEqual(['desactivacion', 'reactivacion']);
    } finally {
      await borrarCuentaTemporal(cuenta.id);
    }
  });

  it('un cambio que no cambia nada no deja registro', async () => {
    const cuenta = await crearCuentaTemporal({ rol: 'caja' });
    try {
      const antes = (await registrosDe(cuenta.id)).length;
      await (
        await clienteComo('admin')
      )
        .from('perfiles')
        .update({ nombre: 'Cuenta temporal' })
        .eq('id', cuenta.id);
      expect(await registrosDe(cuenta.id)).toHaveLength(antes);
    } finally {
      await borrarCuentaTemporal(cuenta.id);
    }
  });
});

// Pedido 243: cargar una compra dejaba una tarjeta de alta y otra de cambio, y cada producto
// vendido guardaba lo que cuesta.
describe('lo que se completa en la misma operacion', () => {
  const compras = new SiembraDeCompras();
  const ventas: string[] = [];
  const categorias: string[] = [];
  afterAll(async () => {
    await compras.borrar();
    await borrarVentas(ventas);
    await borrarMenuDePrueba(categorias);
  }, 60_000);

  it('va en el alta, no como un cambio aparte', async () => {
    const proveedor = await compras.proveedor();
    const forma = await compras.forma(proveedor.id);
    const renglon = { forma_de_compra_id: forma.id, cantidad: 3, precio_unitario_centavos: 1000 };
    const { data, error } = await (
      await clienteComo('admin')
    ).rpc('compras_recibir', {
      datos: {
        proveedor_id: proveedor.id,
        clave: unaClave(),
        fecha: HOY,
        diferencia: 'nota_de_credito',
        renglones: [{ ...renglon, cantidad_pedida: 5 }],
        pago: { tipo: 'por_pagar', vencimiento: HOY },
      },
    });
    if (error) throw new Error(error.message);
    const registros = await registrosDe(data!);
    expect(registros.map((r) => r.accion)).toEqual(['alta']);
  });

  it('un producto vendido no guarda lo que cuesta', async () => {
    const producto = await productoParaVender();
    categorias.push(producto.categoriaId);
    const venta = await sembrarVentaConRenglones({
      fecha: '2099-07-01',
      renglones: [{ producto, cantidad: 1, precioCentavos: 100_000 }],
    });
    ventas.push(venta);
    const { data } = await clienteSecretoDePruebas()
      .from('auditoria')
      .select('despues')
      .eq('tabla', 'renglones_de_venta')
      .eq('despues->>venta_id', venta);
    expect(data).toHaveLength(1);
    expect(data![0]!.despues).not.toHaveProperty('costo_unitario_centavos');
  });
});
