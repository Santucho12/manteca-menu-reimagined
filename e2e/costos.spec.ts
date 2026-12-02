import { expect, test, type Page } from '@playwright/test';
import { SiembraDeCostos, sembrarUnidades } from '../tests/costos-de-prueba';
import { esperarHidratacion, SESIONES } from './ayudas';

test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCostos();
test.afterEach(async () => {
  await siembra.borrar();
  siembra = new SiembraDeCostos();
});

function filaDe(page: Page, producto: string) {
  return page.getByRole('listitem').filter({ hasText: producto });
}

test('carga la receta de un producto y ve su costo, su ganancia y el sugerido', async ({
  page,
}) => {
  const { categoria, producto } = await siembra.menu();
  const insumo = await siembra.insumo(1_000);
  await sembrarUnidades(categoria, 0, 1);
  await page.goto('/admin/costos?filtro=sin_costo');
  await filaDe(page, producto.nombre).getByRole('link', { name: producto.nombre }).click();
  await esperarHidratacion(page.getByRole('button', { name: 'Agregar insumo' }));
  await page.getByRole('button', { name: 'Agregar insumo' }).click();
  await page.getByLabel('Insumo 1', { exact: true }).selectOption(insumo.id);
  await page.getByLabel('Cantidad 1', { exact: true }).fill('35');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Guardamos la receta.')).toBeVisible();
  await page.goto('/admin/costos');
  const fila = filaDe(page, producto.nombre);
  await expect(fila).toContainText('$350,00');
  await expect(fila).toContainText('$650,00');
  await expect(fila).toContainText('65 %');
  await expect(fila).toContainText('Falta la medida en el Menú o una receta propia');
});

test('un producto con varias formas de venta es una sola fila', async ({ page }) => {
  const { categoria, producto } = await siembra.menu([500_000, 300_000]);
  await sembrarUnidades(categoria, 0, 12);
  await sembrarUnidades(categoria, 1, 6);
  await page.goto('/admin/costos');
  const filas = page.getByRole('row').filter({ hasText: producto.nombre });
  await expect(filas).toHaveCount(1);
  await expect(filas).toContainText('$5.000,00');
  await expect(filas).toContainText('$3.000,00');
});

test('debajo del minimo se marca y se filtra', async ({ page }) => {
  const { categoria, producto } = await siembra.menu([50_000, null]);
  const insumo = await siembra.insumo(1_000);
  await sembrarUnidades(categoria, 0, 1);
  await page.goto(`/admin/costos`);
  await filaDe(page, producto.nombre).getByRole('link', { name: producto.nombre }).click();
  await esperarHidratacion(page.getByRole('button', { name: 'Agregar insumo' }));
  await page.getByRole('button', { name: 'Agregar insumo' }).click();
  await page.getByLabel('Insumo 1', { exact: true }).selectOption(insumo.id);
  await page.getByLabel('Cantidad 1', { exact: true }).fill('35');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Guardamos la receta.')).toBeVisible();
  await page.goto('/admin/costos?filtro=debajo');
  await expect(filaDe(page, producto.nombre)).toContainText('Debajo del mínimo');
});

test('en Ajustes cambia los margenes y el agregado; la medida viene del Menu', async ({ page }) => {
  const { categoria } = await siembra.menu();
  await sembrarUnidades(categoria, 1, 12);
  await page.goto('/admin/costos/ajustes');
  await esperarHidratacion(page.getByLabel('Margen objetivo'));
  await page.getByLabel('Margen objetivo').fill('70');
  await page.getByLabel('Margen mínimo').fill('55');
  await page.getByRole('button', { name: 'Guardar márgenes' }).click();
  await expect(page.getByText('Guardamos los márgenes.')).toBeVisible();
  const formulario = page.getByRole('form', { name: `Packaging de ${categoria.nombre}` });
  const docena = formulario.getByRole('group', { name: `${categoria.nombre} · Docena` });
  await expect(docena.getByText('12 unidades')).toBeVisible();
  const alMenu = docena.getByRole('link', {
    name: `Cambiar ${categoria.nombre} · Docena en el Menú`,
  });
  await expect(alMenu).toHaveAttribute('href', `/admin/menu/categorias/${categoria.id}`);
  await docena.getByLabel('Gasto en packaging').fill('500');
  await formulario.getByRole('button', { name: 'Guardar' }).click();
  await expect(formulario.getByText('Guardado.')).toBeVisible();
  await page.getByLabel('Margen objetivo').fill('65');
  await page.getByLabel('Margen mínimo').fill('50');
  await page.getByRole('button', { name: 'Guardar márgenes' }).click();
});

test('guarda capturas de la lista y de una receta', async ({ page }, info) => {
  const { producto } = await siembra.menu();
  await page.goto('/admin/costos');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `e2e/capturas/costos-${info.project.name}.png`, fullPage: true });
  await page.goto(`/admin/costos/productos/${producto.id}`);
  await page.screenshot({ path: `e2e/capturas/receta-${info.project.name}.png`, fullPage: true });
});

for (const rol of ['caja', 'invitado'] as const) {
  test.describe(`con la sesion de ${rol}`, () => {
    test.use({ storageState: SESIONES[rol] });

    test('no entra a costos', async ({ page }) => {
      await page.goto('/admin/costos');
      await expect(page).toHaveURL(/\/admin$/);
    });
  });
}
