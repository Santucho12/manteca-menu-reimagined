import { expect, test, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import { esperarHidratacion, SESIONES } from './ayudas';

// La mercaderia en Gastos (Santiago, 2026-11-25, pedido 118): reemplaza a la prueba de Compras.
test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCompras();
test.afterEach(async () => {
  await siembra.borrar();
  siembra = new SiembraDeCompras();
});

const HOY = diaEnArgentina(new Date());

async function cargarArticulo(page: Page, cantidad: string, precio: string) {
  await page.getByRole('button', { name: 'Agregar artículo' }).click();
  await page.getByLabel('Qué llegó', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Cantidad', { exact: true }).fill(cantidad);
  await page.getByLabel('Precio de cada una').fill(precio);
}

test('carga mercaderia con lo que vino: queda su gasto y el insumo toma el precio', async ({
  page,
}) => {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  await page.goto(`/admin/gastos/mercaderia?proveedor=${proveedor.id}&fecha=${HOY}`);
  await esperarHidratacion(page.getByLabel('Proveedor'));
  await cargarArticulo(page, '2', '30.000');
  await expect(page.getByText('$60.000,00', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await expect(page.getByRole('heading', { name: 'Lo que vino', exact: true })).toBeVisible();
  await page.goto(`/admin/materia-prima/${forma.insumoId}`);
  await expect(page.getByText('$1.200,00 el kg')).toBeVisible();
});

test('a un gasto de la caja le agrega lo que vino y despues se lo saca', async ({ page }) => {
  const proveedor = await siembra.proveedor();
  await siembra.forma(proveedor.id);
  const gasto = await siembra.gastoAnotado(5_000, HOY);
  await page.goto(`/admin/gastos/${gasto}`);
  await page.getByRole('link', { name: 'Agregar qué vino' }).click();
  await esperarHidratacion(page.getByLabel('Proveedor'));
  await page.getByLabel('Proveedor').selectOption({ label: proveedor.nombre });
  await cargarArticulo(page, '1', '40');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Lo que vino', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sacar lo que vino' }).click();
  await page.getByLabel('Motivo').fill('No era esto');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByRole('link', { name: 'Agregar qué vino' })).toBeVisible();
});

test('arma un pedido desde el proveedor y lo recibe', async ({ page }) => {
  const proveedor = await siembra.proveedor({ telefono: '5491123456789' });
  await siembra.forma(proveedor.id);
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await page.getByRole('link', { name: 'Armar pedido' }).click();
  await esperarHidratacion(page.getByRole('button', { name: 'Agregar artículo' }));
  await page.getByRole('button', { name: 'Agregar artículo' }).click();
  await page.getByLabel('Qué pedís', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Cantidad', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Guardar pedido' }).click();
  await expect(page.getByRole('link', { name: 'Mandar por WhatsApp' })).toHaveAttribute(
    'href',
    /wa\.me\/5491123456789\?text=/,
  );
  await page.getByRole('link', { name: 'Recibir' }).click();
  await expect(page.getByLabel('Cantidad', { exact: true })).toHaveValue('3');
  await page.getByRole('button', { name: 'Recibir el pedido' }).click();
  await expect(page.getByRole('heading', { name: 'Lo que vino', exact: true })).toBeVisible();
});

// Pedido 124: se ve el total estimado, el pedido se cambia, y desactivado no se recibe.
test('cambia un pedido, y con el proveedor desactivado solo deja anularlo', async ({ page }) => {
  const proveedor = await siembra.proveedor();
  await siembra.forma(proveedor.id);
  await page.goto(`/admin/proveedores/${proveedor.id}/pedido`);
  await esperarHidratacion(page.getByRole('button', { name: 'Agregar artículo' }));
  await page.getByRole('button', { name: 'Agregar artículo' }).click();
  await page.getByLabel('Qué pedís', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Cantidad', { exact: true }).fill('3');
  await expect(page.getByText('Total estimado: $96.000,00')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar pedido' }).click();
  await page.getByRole('link', { name: 'Cambiar' }).click();
  await esperarHidratacion(page.getByLabel('Cantidad', { exact: true }));
  await page.getByLabel('Cantidad', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText(/^5 × /)).toBeVisible();
  await page.getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.getByRole('link', { name: 'Recibir' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Armar pedido' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Anular pedido' })).toBeVisible();
});

test('guarda capturas de Gastos con la mercaderia y del formulario', async ({ page }, info) => {
  await page.goto('/admin/gastos?tipo=mercaderia');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `e2e/capturas/mercaderia-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto('/admin/gastos/mercaderia');
  await page.screenshot({
    path: `e2e/capturas/mercaderia-carga-${info.project.name}.png`,
    fullPage: true,
  });
});

for (const rol of ['caja', 'invitado'] as const) {
  test.describe(`con la sesion de ${rol}`, () => {
    test.use({ storageState: SESIONES[rol] });

    test('no entra a cargar mercaderia', async ({ page }) => {
      await page.goto('/admin/gastos/mercaderia');
      await expect(page).toHaveURL(/\/admin(\/caja)?$/);
    });
  });
}
