import { expect, test, type Page } from '@playwright/test';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import { esperarHidratacion, SESIONES } from './ayudas';

// Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199): reemplaza a la prueba de la
// mercadería en Gastos.
test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCompras();
test.afterEach(async () => {
  await siembra.borrar();
  siembra = new SiembraDeCompras();
});

/** Un artículo del proveedor número `cual` de la compra (0 es el primero). */
async function cargarArticulo(page: Page, cantidad: string, precio: string, cual = 0) {
  await page.getByRole('button', { name: 'Agregar artículo' }).nth(cual).click();
  await page.getByLabel('Qué', { exact: true }).nth(cual).selectOption({ index: 1 });
  await page.getByLabel('Cantidad', { exact: true }).nth(cual).fill(cantidad);
  await page.getByLabel('Precio de cada una').nth(cual).fill(precio);
}

test('desde el proveedor, una compra pagada: queda su ficha y el insumo toma el precio', async ({
  page,
}) => {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await page.getByRole('link', { name: 'Nueva compra' }).click();
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await expect(page.getByLabel('Proveedor', { exact: true })).toHaveValue(proveedor.id);
  await cargarArticulo(page, '2', '30.000');
  await page.getByText('Ya lo pagué', { exact: true }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await expect(page.getByRole('heading', { name: `Compra a ${proveedor.nombre}` })).toBeVisible();
  await expect(page.getByText('Pagada', { exact: true })).toBeVisible();
  await page.goto(`/admin/materia-prima/${forma.insumoId}`);
  await expect(page.getByText('$1.200,00 el kg')).toBeVisible();
});

test('una compra a dos proveedores deja dos compras, cada una con su pago', async ({ page }) => {
  const uno = await siembra.proveedor();
  await siembra.forma(uno.id);
  const otro = await siembra.proveedor();
  await siembra.forma(otro.id);
  await page.goto('/admin/compras/nueva');
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await page.getByLabel('Proveedor', { exact: true }).selectOption({ label: uno.nombre });
  await cargarArticulo(page, '1', '1.000');
  await page.getByText('Ya lo pagué', { exact: true }).click();
  await page.getByRole('button', { name: 'Agregar otro proveedor' }).click();
  await page.getByLabel('Proveedor', { exact: true }).nth(1).selectOption({ label: otro.nombre });
  await cargarArticulo(page, '1', '2.000', 1);
  await page.getByText('Lo pago el…', { exact: true }).nth(1).click();
  await page.getByRole('button', { name: 'En 7 días' }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await expect(page).toHaveURL(/\/admin\/compras$/);
  // El nombre también está en el filtro de proveedores: se busca en la lista, que se ve.
  const enLaLista = (nombre: string) => page.locator(`text=${nombre} >> visible=true`).first();
  await expect(enLaLista(uno.nombre)).toBeVisible();
  await expect(enLaLista(otro.nombre)).toBeVisible();
});

test('desde Materia prima, Pedir arranca la compra con ese proveedor y ese artículo', async ({
  page,
}) => {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  await page.goto(`/admin/materia-prima/${forma.insumoId}`);
  await page.getByRole('link', { name: 'Pedir' }).first().click();
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await expect(page.getByLabel('Proveedor', { exact: true })).toHaveValue(proveedor.id);
  await expect(page.getByLabel('Qué', { exact: true })).toHaveValue(forma.id);
});

// Editar lo que vino (pedido 190), ya en Compras: pagada, la diferencia se nombra.
test('edita una compra pagada y dice qué pasó con la diferencia', async ({ page }) => {
  const proveedor = await siembra.proveedor();
  await siembra.forma(proveedor.id);
  await page.goto(`/admin/compras/nueva?proveedor=${proveedor.id}`);
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await cargarArticulo(page, '2', '30.000');
  await page.getByText('Ya lo pagué', { exact: true }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await page.getByRole('link', { name: 'Editar', exact: true }).click();
  await esperarHidratacion(page.getByLabel('Cantidad', { exact: true }));
  await page.getByLabel('Cantidad', { exact: true }).fill('1');
  await expect(page.getByText('Pagaste $30.000,00 más de lo que vino.').first()).toBeVisible();
  await page.getByText('Me dieron una nota de crédito', { exact: true }).click();
  await page.getByRole('button', { name: 'Guardar lo que vino' }).click();
  await expect(page.getByRole('heading', { name: `Compra a ${proveedor.nombre}` })).toBeVisible();
});

// Por pagar y vino menos (Santiago, 2026-12-18, pedido 229): se sigue debiendo la factura y la
// diferencia queda como nota de crédito.
test('edita una compra por pagar que vino de menos y queda la nota de crédito', async ({
  page,
}) => {
  const proveedor = await siembra.proveedor();
  await siembra.forma(proveedor.id);
  await page.goto(`/admin/compras/nueva?proveedor=${proveedor.id}`);
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await cargarArticulo(page, '2', '30.000');
  await page.getByText('Lo pago el…', { exact: true }).click();
  await page.getByRole('button', { name: 'En 7 días' }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await page.getByRole('link', { name: 'Editar', exact: true }).click();
  await esperarHidratacion(page.getByLabel('Cantidad', { exact: true }));
  await page.getByLabel('Cantidad', { exact: true }).fill('1');
  await expect(
    page.getByText('La factura dice $30.000,00 más de lo que vino.').first(),
  ).toBeVisible();
  await page.getByText('Me dieron una nota de crédito', { exact: true }).click();
  await page.getByRole('button', { name: 'Guardar lo que vino' }).click();
  await expect(page.getByRole('heading', { name: `Compra a ${proveedor.nombre}` })).toBeVisible();
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  const saldo = page.getByText('Saldo a favor', { exact: true }).locator('xpath=..');
  await expect(saldo).toContainText('$30.000,00');
  await expect(page.getByRole('list', { name: 'Lo que le debés' })).toContainText('$60.000,00');
});

// Volver a pedir (Santiago, 2026-11-30, pedido 203).
test('vuelve a pedir lo mismo desde la ficha de una compra', async ({ page }) => {
  const proveedor = await siembra.proveedor();
  await siembra.forma(proveedor.id);
  await page.goto(`/admin/compras/nueva?proveedor=${proveedor.id}`);
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await cargarArticulo(page, '3', '1.000');
  await page.getByText('Ya lo pagué', { exact: true }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await page.getByRole('link', { name: 'Volver a pedir' }).click();
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await expect(page.getByLabel('Proveedor', { exact: true })).toHaveValue(proveedor.id);
  await expect(page.getByLabel('Cantidad', { exact: true })).toHaveValue('3');
});

// Por pagar y vino menos, también se puede pagar solo lo que vino (Santiago, 2026-12-18, pedido 230).
test('edita una compra por pagar que vino de menos y le paga solo lo que vino', async ({
  page,
}) => {
  const proveedor = await siembra.proveedor();
  await siembra.forma(proveedor.id);
  await page.goto(`/admin/compras/nueva?proveedor=${proveedor.id}`);
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await cargarArticulo(page, '2', '30.000');
  await page.getByText('Lo pago el…', { exact: true }).click();
  await page.getByRole('button', { name: 'En 7 días' }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await page.getByRole('link', { name: 'Editar', exact: true }).click();
  await esperarHidratacion(page.getByLabel('Cantidad', { exact: true }));
  await page.getByLabel('Cantidad', { exact: true }).fill('1');
  await page.getByText('Le pago solo lo que vino', { exact: true }).click();
  await expect(page.getByText('Lo que queda por pagar pasa a ser este total.')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar lo que vino' }).click();
  await expect(page.getByRole('heading', { name: `Compra a ${proveedor.nombre}` })).toBeVisible();
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await expect(page.getByRole('list', { name: 'Lo que le debés' })).toContainText('$30.000,00');
  const saldo = page.getByText('Saldo a favor', { exact: true }).locator('xpath=..');
  await expect(saldo).not.toContainText('$30.000,00');
});
