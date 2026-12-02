import { expect, test, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { borrarCierres, idsDeCierresDe } from '../tests/cierres-de-prueba';
import {
  sembrarCategoria,
  sembrarProducto,
  type CategoriaSembrada,
  type ProductoSembrado,
} from '../tests/menu-de-prueba';
import { borrarVentas, idsDeVentasDelProducto, sembrarCanal } from '../tests/ventas-de-prueba';
import {
  SESIONES,
  abrirVender,
  formaDelProducto,
  irAlCobro,
  medioDePago,
  terminarCierre,
  ventanaDeCobro,
} from './ayudas';

const HOY = diaEnArgentina(new Date());
let categoria: CategoriaSembrada;
let producto: ProductoSembrado;
let plataforma: { id: string; nombre: string };

test.beforeEach(async () => {
  categoria = await sembrarCategoria({ presentaciones: ['Unidad'], compartidos: [4000000] });
  producto = await sembrarProducto(categoria, { precios: [null] });
  plataforma = await sembrarCanal(true, `Plataforma ${Date.now()}`);
});

test.afterEach(async () => {
  await borrarCierres(await idsDeCierresDe([HOY]));
  const vendidas = await idsDeVentasDelProducto(producto.id);
  await borrarVentas(vendidas, { canales: [plataforma.id], categoriasDelMenu: [categoria.id] });
});

test.describe('con la sesión de admin', () => {
  test.use({ storageState: SESIONES.admin });

  // El admin elige qué tipos se controlan (pedido 126): uno nuevo llega prendido.
  test('en Tipos de venta cada tipo tiene su interruptor del cierre', async ({ page }) => {
    await page.goto('/admin/ventas/canales');
    await expect(page.getByText(plataforma.nombre)).toBeVisible();
    const nombre = `Tipo de venta ${plataforma.nombre}: se controla en el cierre`;
    await expect(page.getByRole('switch', { name: nombre })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});

// El tipo de venta y el medio se eligen en la ventana de cobro.
async function venderDelTipo(page: Page) {
  await abrirVender(page);
  await page
    .getByRole('navigation', { name: 'Categorías' })
    .getByRole('button', { name: categoria.nombre })
    .click();
  await formaDelProducto(page, producto.nombre, 'Unidad').click();
  await irAlCobro(page);
  const tipos = ventanaDeCobro(page).getByRole('group', { name: 'Tipo de venta' });
  await tipos.getByRole('button', { name: plataforma.nombre, exact: true }).click();
  await medioDePago(page, 'Efectivo').click();
  await ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' }).click();
  await expect(page.getByText(/Venta guardada/)).toBeVisible();
}

test.describe('con la sesión de caja', () => {
  test.use({ storageState: SESIONES.caja });

  test('vende con un tipo, lo controla en el cierre y da correcto', async ({ page }) => {
    await venderDelTipo(page);
    await page.goto(`/admin/caja?fecha=${HOY}&turno=1`);
    await page.getByLabel('Fondo inicial').fill('0');
    // Sin Fuera de la caja (pedido 102): la venta del tipo se cobra en efectivo y queda en la caja.
    await page.getByLabel('Efectivo', { exact: true }).fill('40.000');
    await page.getByRole('textbox', { name: 'Queda en caja' }).fill('40.000');
    await terminarCierre(page, { facturado: { [plataforma.nombre]: '40.000' } });
    await expect(page).toHaveURL(/\/admin\/caja\/cierres\//);
    // Cada tipo es una fila de «Tipos de venta»: facturado, cargado y el resultado (tabla desde
    // 1024 px, tarjeta más angosto).
    const tipos = page.getByRole('region', { name: 'Tipos de venta' });
    const fila = tipos
      .getByRole('row')
      .or(tipos.getByRole('listitem'))
      .filter({ hasText: plataforma.nombre });
    await expect(fila).toContainText(/\$40\.000,00[\s\S]*\$40\.000,00/);
    await expect(fila).toContainText('Da correcto');
  });
});
