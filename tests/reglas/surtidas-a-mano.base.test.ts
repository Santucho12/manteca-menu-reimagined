import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { guardarVentaDelMostrador } from '../../src/lib/vender/escritura';
import type { VentaDelMostrador } from '../../src/lib/vender/esquemas';
import { sembrarUnidades } from '../costos-de-prueba';
import { sembrarCategoria, type CategoriaSembrada } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, ventaDe } from '../ventas-de-prueba';

// Punto 1 de la revisión general (Santiago, 2026-12-21, pedido 239): una docena surtida con el
// precio cambiado, como las de Pedidos Ya, no se podía cobrar.
const HOY = diaEnArgentina(new Date());
const ventas: string[] = [];
let categoria: CategoriaSembrada;

// Docena $18.000 y Unidad $2.000, para todos.
beforeAll(async () => {
  categoria = await sembrarCategoria({
    presentaciones: ['Docena', 'Unidad'],
    compartidos: [1_800_000, 200_000],
  });
  await sembrarUnidades(categoria, 0, 12);
  await sembrarUnidades(categoria, 1, 1);
}, 30_000);

afterAll(() => borrarVentas(ventas, { categoriasDelMenu: [categoria.id] }), 30_000);

const surtida = (forma: 0 | 1, cantidad: number, precioCentavos: number) => ({
  surtida: true,
  productoId: `surtidas:${categoria.id}`,
  presentacionId: categoria.presentaciones[forma]!.id,
  cantidad,
  precioCentavos,
});

async function vender(renglones: VentaDelMostrador['renglones'], totalCentavos: number) {
  const resultado = await guardarVentaDelMostrador(await clienteComo('caja'), {
    clave: crypto.randomUUID(),
    renglones,
    motivoPrecio: 'Pedidos Ya',
    pagos: [{ medio: 'efectivo', montoCentavos: totalCentavos }],
  });
  if (!resultado.ok) throw new Error(resultado.mensaje);
  ventas.push(resultado.datos.id);
  return ventaDe(resultado.datos.id);
}

describe('una forma surtida con el precio a mano', () => {
  it('se cobra al precio escrito y guarda el que tenía el menú', async () => {
    const docena = { ...surtida(0, 1, 1_800_000), precioEspecial: 1_500_000 };
    const venta = await vender([docena], 1_500_000);
    expect(venta.total_centavos).toBe(1_500_000);
    expect(venta.motivo_precio).toBe('Pedidos Ya');
    expect(venta.renglones).toEqual([
      expect.objectContaining({
        surtida: true,
        precio_cambiado: true,
        precio_unitario_centavos: 1_500_000,
        precio_menu_centavos: 1_800_000,
        subtotal_centavos: 1_500_000,
      }),
    ]);
  });

  it('no entra en el precio por cantidad', async () => {
    // Doce sueltas a $1.900 son $22.800: con el precio del menú se cobraría la docena, $18.000.
    const sueltas = { ...surtida(1, 12, 200_000), precioEspecial: 190_000 };
    expect((await vender([sueltas], 2_280_000)).total_centavos).toBe(2_280_000);
  });

  it('cuenta en lo cobrado por debajo del menú', async () => {
    const docena = { ...surtida(0, 2, 1_800_000), precioEspecial: 1_500_000 };
    const venta = await vender([docena], 3_000_000);
    const admin = await clienteComo('admin');
    const { data } = await admin.rpc('reporte_lo_que_no_se_cobro', { desde: HOY, hasta: HOY });
    const fila = (data as { venta_id: string; bajado_centavos: number }[]).find(
      (f) => f.venta_id === venta.id,
    );
    expect(fila?.bajado_centavos).toBe(600_000);
  });
});
