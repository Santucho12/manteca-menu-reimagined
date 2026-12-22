import { expect, test, type Page } from '@playwright/test';
import { MENSAJES_DEL_MOSTRADOR } from '../src/lib/vender/escritura';
import { clienteSecretoDePruebas } from '../tests/clientes';
import {
  sembrarCategoria,
  sembrarProducto,
  type CategoriaSembrada,
  type ProductoSembrado,
} from '../tests/menu-de-prueba';
import { sembrarUnidades } from '../tests/costos-de-prueba';
import { borrarVentas, idsDeVentasDeLasFormas, ventaDe } from '../tests/ventas-de-prueba';
import {
  SESIONES,
  abrirVender,
  cuenta,
  formaDelProducto,
  irAlCobro,
  medioDePago,
  ventanaDeCobro,
  volverALosProductos,
} from './ayudas';

let categoria: CategoriaSembrada;
let medialuna: ProductoSembrado;

// Docena $18.000 y Unidad $2.000, el precio de la categoría para todos sus productos.
test.beforeEach(async () => {
  categoria = await sembrarCategoria({
    presentaciones: ['Docena', 'Unidad'],
    compartidos: [1800000, 200000],
  });
  // Cuánto trae cada forma, como en las Facturas del Menú: sin eso no hay tarjeta surtida.
  await sembrarUnidades(categoria, 0, 12);
  await sembrarUnidades(categoria, 1, 1);
  medialuna = await sembrarProducto(categoria, { precios: [null, null] });
});

const formas = () => categoria.presentaciones.map((p) => p.id);
const ventasDeLaCategoria = () => idsDeVentasDeLasFormas(formas());

test.afterEach(async () => {
  await borrarVentas(await ventasDeLaCategoria(), { categoriasDelMenu: [categoria.id] });
});

async function abrirLaCategoria(page: Page) {
  await abrirVender(page);
  await page
    .getByRole('navigation', { name: 'Categorías' })
    .getByRole('button', { name: categoria.nombre })
    .click();
}

// Con precio para todos, la categoría es una sola tarjeta, sin elegir cuáles (pedido 226).
const sumar = (page: Page, forma: string) => formaDelProducto(page, categoria.nombre, forma);
const renglones = (page: Page) => cuenta(page).getByRole('listitem');

async function laVenta() {
  await expect.poll(async () => (await ventasDeLaCategoria()).length).toBe(1);
  return ventaDe((await ventasDeLaCategoria())[0]!);
}

test.describe('con la sesion de caja', () => {
  test.use({ storageState: SESIONES.caja });

  test('arma la cuenta, cobra en efectivo y calcula el vuelto en Ventas', async ({ page }) => {
    await abrirLaCategoria(page);
    await sumar(page, 'Docena').click();
    await sumar(page, 'Docena').click();
    await sumar(page, 'Unidad').click();
    await expect(renglones(page)).toHaveCount(2);
    const unidad = renglones(page).filter({ hasText: 'Unidad' });
    await unidad.getByRole('button', { name: `Uno menos de ${categoria.nombre} surtidas` }).click();
    await expect(renglones(page)).toHaveCount(1);
    await expect(renglones(page)).toContainText('Docena');
    await irAlCobro(page);
    await medioDePago(page, 'Efectivo').click();
    await ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' }).click();
    await expect(page.getByText('Venta guardada: $36.000,00')).toBeVisible();
    // Cobrado en efectivo, lleva a Ventas con la ventana del vuelto (pedido 102).
    await expect(page).toHaveURL(/\/admin\/ventas\?vuelto=3600000/);
    const vuelto = page.getByRole('dialog', { name: 'Calcular vuelto' });
    await vuelto.getByLabel('Con cuánto pagó').fill('40.000');
    await expect(vuelto).toContainText('$4.000,00');
    const venta = await laVenta();
    expect(venta).toMatchObject({ origen: 'mostrador', en_la_caja: true, total_centavos: 3600000 });
    expect(venta.pagos).toMatchObject([{ medio: 'efectivo', monto_centavos: 3600000 }]);
  });

  test('las facturas se cobran sin elegir cuáles (pedido 226)', async ({ page }) => {
    await abrirLaCategoria(page);
    const productos = page.getByRole('region', { name: 'Productos' });
    await expect(productos.getByText(medialuna.nombre)).toHaveCount(0);
    await sumar(page, 'Docena').click();
    await expect(renglones(page)).toContainText(`${categoria.nombre} surtidas`);
    await irAlCobro(page);
    await medioDePago(page, 'QR').click();
    await ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' }).click();
    await expect(page.getByText('Venta guardada: $18.000,00')).toBeVisible();
    const venta = await laVenta();
    expect(venta.renglones).toMatchObject([{ producto_id: null, surtida: true, cantidad: 1 }]);
  });

  test('cobra con dos medios: una parte en efectivo y el resto con débito', async ({ page }) => {
    await abrirLaCategoria(page);
    await sumar(page, 'Docena').click();
    await irAlCobro(page);
    await medioDePago(page, 'Efectivo').click();
    await ventanaDeCobro(page).getByRole('switch', { name: 'Paga con dos medios' }).click();
    await ventanaDeCobro(page).getByLabel('Cuánto va con el primero').fill('5.000');
    // El segundo se elige de los que quedan, sin el primero.
    await medioDePago(page, 'Tarjeta de débito').last().click();
    await expect(ventanaDeCobro(page)).toContainText('Con Tarjeta de débito van $13.000,00.');
    await ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' }).click();
    await expect(page.getByText('Venta guardada: $18.000,00')).toBeVisible();
    const venta = await laVenta();
    const pagos = venta.pagos.map((p) => [p.medio, p.monto_centavos]).sort();
    expect(pagos).toEqual([
      ['debito', 1300000],
      ['efectivo', 500000],
    ]);
  });

  test('si cambió un precio con la cuenta armada, no cobra y trae el precio nuevo', async ({
    page,
  }) => {
    await abrirLaCategoria(page);
    await sumar(page, 'Docena').click();
    await clienteSecretoDePruebas()
      .from('precios')
      .update({ monto_centavos: 1900000 })
      .eq('presentacion_id', categoria.presentaciones[0]!.id)
      .is('producto_id', null);
    await irAlCobro(page);
    await medioDePago(page, 'QR').click();
    await ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' }).click();
    await expect(ventanaDeCobro(page).getByRole('alert')).toHaveText(MENSAJES_DEL_MOSTRADOR.precio);
    await volverALosProductos(page);
    await expect(sumar(page, 'Docena')).toContainText('$19.000');
    await expect(renglones(page)).toHaveCount(1);
    expect(await ventasDeLaCategoria()).toEqual([]);
  });

  test('las categorías se ven enteras: ninguna queda cortada', async ({ page }) => {
    await abrirLaCategoria(page);
    const barra = page.getByRole('navigation', { name: 'Categorías' });
    const caja = (await barra.boundingBox())!;
    for (const categoria of await barra.getByRole('button').all()) {
      const boton = (await categoria.boundingBox())!;
      expect(boton.x).toBeGreaterThanOrEqual(caja.x);
      expect(boton.x + boton.width).toBeLessThanOrEqual(caja.x + caja.width + 1);
    }
  });

  // Pedido 246: a 360 px, el total no se mete debajo del botón de cobrar.
  test('en un celular chico, el total y el botón de cobrar no se pisan', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await abrirLaCategoria(page);
    for (let i = 0; i < 6; i++) await sumar(page, 'Docena').click();
    await irAlCobro(page);
    const total = ventanaDeCobro(page).getByText('$108.000,00', { exact: true });
    const boton = ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' });
    // Lo que ocupa el texto escrito, no su caja: la caja se achica y el número se sale.
    const t = await total.evaluate((e) => {
      const rango = document.createRange();
      rango.selectNodeContents(e);
      const r = rango.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
    const b = (await boton.boundingBox())!;
    const aLaIzquierda = t.x + t.width <= b.x;
    const arriba = t.y + t.height <= b.y || b.y + b.height <= t.y;
    expect(aLaIzquierda || arriba).toBe(true);
  });

  test('sin medio elegido no cobra', async ({ page }) => {
    await abrirLaCategoria(page);
    await sumar(page, 'Unidad').click();
    await irAlCobro(page);
    await expect(ventanaDeCobro(page)).toContainText('$2.000,00');
    await expect(
      ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' }),
    ).toBeDisabled();
  });

  test('guarda capturas del mostrador', async ({ page }, info) => {
    await abrirLaCategoria(page);
    await sumar(page, 'Docena').click();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `e2e/capturas/vender-${info.project.name}.png`, fullPage: true });
  });
});

test.describe('con la sesion del admin', () => {
  test.use({ storageState: SESIONES.admin });

  test('también vende desde Vender', async ({ page }) => {
    await abrirLaCategoria(page);
    await sumar(page, 'Unidad').click();
    await irAlCobro(page);
    await medioDePago(page, 'Transferencia').click();
    await ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' }).click();
    await expect(page.getByText('Venta guardada: $2.000,00')).toBeVisible();
  });
});

test.describe('con la sesion del invitado', () => {
  test.use({ storageState: SESIONES.invitado });

  test('no entra a Vender', async ({ page }) => {
    await page.goto('/admin/vender');
    await expect(page).toHaveURL(/\/admin$/);
  });
});
