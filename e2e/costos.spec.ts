import { expect, test, type Page } from '@playwright/test';
import { SiembraDeCostos, sembrarUnidades } from '../tests/costos-de-prueba';
import { esperarHidratacion, SESIONES } from './ayudas';

test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCostos();
test.afterEach(async () => {
  await siembra.borrar();
  siembra = new SiembraDeCostos();
});

// Tabla desde 1024 px y tarjetas más angosto: vale la que esté a la vista.
function filaDe(page: Page, producto: string) {
  return page.getByRole('row').or(page.getByRole('listitem')).filter({ hasText: producto });
}

// Con una forma sin medida (la Docena sembrada), la receta va por tamaño: una por forma, y la
// primera es la de la Unidad.
async function cargarRecetaDeLaUnidad(page: Page, insumoId: string) {
  const receta = page.getByRole('main').locator('form').first();
  await esperarHidratacion(receta.getByRole('button', { name: 'Agregar insumo' }));
  await receta.getByRole('button', { name: 'Agregar insumo' }).click();
  await receta.getByLabel('Insumo 1', { exact: true }).selectOption(insumoId);
  await receta.getByLabel('Cantidad', { exact: true }).fill('35');
  await receta.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByText(/Guardamos la receta\./)).toBeVisible();
}

test('carga la receta de un producto y ve su costo, su ganancia y el sugerido', async ({
  page,
}, info) => {
  const { categoria, producto } = await siembra.menu();
  const insumo = await siembra.insumo(1_000);
  await sembrarUnidades(categoria, 0, 1);
  await page.goto('/admin/costos?filtro=sin_costo');
  await filaDe(page, producto.nombre).getByRole('link', { name: producto.nombre }).click();
  await cargarRecetaDeLaUnidad(page, insumo.id);
  await page.goto('/admin/costos');
  const fila = filaDe(page, producto.nombre);
  await expect(fila).toContainText('$350,00');
  // La tarjeta del celular dice costo, precio y porcentaje; la ganancia en pesos, la tabla.
  if (info.project.name === 'computadora') await expect(fila).toContainText('$650,00');
  // El recargo: $650 sobre $350 de costo (pedido 222).
  await expect(fila).toContainText('185,7 %');
  // Con la receta por tamaño, a la Docena sin medida le falta la suya.
  await expect(fila).toContainText('Falta la receta');
});

test('un producto con varias formas de venta es una sola fila', async ({ page }, info) => {
  const { categoria, producto } = await siembra.menu([500_000, 300_000]);
  await sembrarUnidades(categoria, 0, 12);
  await sembrarUnidades(categoria, 1, 6);
  await page.goto('/admin/costos');
  const filas = filaDe(page, producto.nombre);
  await expect(filas).toHaveCount(1);
  await expect(filas).toContainText(/Unidad[\s\S]*Docena/);
  // Sin costo, la tarjeta del celular no repite los precios: los tiene la tabla.
  if (info.project.name !== 'computadora') return;
  await expect(filas).toContainText('$5.000,00');
  await expect(filas).toContainText('$3.000,00');
});

test('debajo del minimo se marca y se filtra', async ({ page }) => {
  const { categoria, producto } = await siembra.menu([50_000, null]);
  const insumo = await siembra.insumo(1_000);
  await sembrarUnidades(categoria, 0, 1);
  await page.goto(`/admin/costos`);
  await filaDe(page, producto.nombre).getByRole('link', { name: producto.nombre }).click();
  await cargarRecetaDeLaUnidad(page, insumo.id);
  await page.goto('/admin/costos?filtro=debajo');
  // El filtro lo trae; en la fila, el 42,9 % de recargo va en rojo con su aviso, que no es solo el color
  // (pedido 214).
  await expect(filaDe(page, producto.nombre)).toContainText('42,9 %');
  await expect(filaDe(page, producto.nombre)).toContainText('Debajo del mínimo');
});

test('en Ajustes cambia los recargos y el agregado; la medida viene del Menu', async ({ page }) => {
  const { categoria } = await siembra.menu();
  await sembrarUnidades(categoria, 1, 12);
  await page.goto('/admin/costos/ajustes');
  await esperarHidratacion(page.getByLabel('Recargo objetivo'));
  await page.getByLabel('Recargo objetivo').fill('200');
  await page.getByLabel('Recargo mínimo').fill('120');
  await page.getByRole('button', { name: 'Guardar recargos' }).click();
  await expect(page.getByText('Guardamos los recargos.')).toBeVisible();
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
  await page.getByLabel('Recargo objetivo').fill('186');
  await page.getByLabel('Recargo mínimo').fill('100');
  await page.getByRole('button', { name: 'Guardar recargos' }).click();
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
