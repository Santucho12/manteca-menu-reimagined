import { expect, test } from '@playwright/test';
import { SESIONES, esperarHidratacion } from './ayudas';
import {
  borrarReportes,
  PERIODO_E2E,
  sembrarReportes,
  type SiembraDeReportes,
} from './reportes-de-prueba';

// Lo que sumó la revisión de Reportes (pedido 148), sobre la siembra de abril de 2018.
test.use({ storageState: SESIONES.admin });

let siembra: SiembraDeReportes;
test.beforeAll(async () => {
  siembra = await sembrarReportes();
});
test.afterAll(async () => {
  await borrarReportes(siembra);
});

const DE_ABRIL = `desde=${PERIODO_E2E.desde}&hasta=${PERIODO_E2E.hasta}`;

test('productos: la vista se elige entre las cifras y el gráfico, y no se ordena (pedidos 156 y 157)', async ({
  page,
}) => {
  // Arranca por categoría, a la izquierda; Por producto se elige a la derecha.
  await page.goto(`/admin/reportes/productos?${DE_ABRIL}`);
  const vista = page.getByRole('navigation', { name: 'Ver por producto o por categoría' });
  await expect(vista.getByRole('link')).toHaveText(['Por categoría', 'Por producto']);
  await expect(
    page.getByRole('region', { name: 'Las diez categorías que más vendieron' }),
  ).toBeVisible();
  await vista.getByRole('link', { name: 'Por producto' }).click();
  await expect(page).toHaveURL(/vista=productos/);
  await expect(page).toHaveURL(new RegExp(DE_ABRIL));
  await expect(page.getByRole('region', { name: 'Los diez que más vendieron' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Ver la tabla' })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Ordenar la tabla' })).toHaveCount(0);
});

test('productos: cambiar el período conserva Por producto', async ({ page }) => {
  await page.goto(`/admin/reportes/productos?${DE_ABRIL}&vista=productos`);
  // Con fechas propias la píldora llega en Personalizado: apagarlo muestra los atajos.
  const personalizado = page.getByRole('switch', { name: 'Personalizado' });
  await esperarHidratacion(personalizado);
  await personalizado.click();
  await page.getByRole('group', { name: 'Período' }).getByRole('button', { name: 'Mes' }).click();
  await expect(page).toHaveURL(/desde=\d{4}-\d{2}-01/);
  await expect(page).toHaveURL(/vista=productos/);
});

test('caja y equipo: tocar un cierre abre su detalle', async ({ page }, info) => {
  test.skip(info.project.name !== 'computadora', 'La tabla es de la computadora');
  await page.goto(`/admin/reportes/caja?${DE_ABRIL}`);
  await page
    .getByRole('table', { name: 'Cierres por día' })
    .getByRole('row')
    .filter({ hasText: /10\/04\/2018/ })
    .getByRole('link')
    .click();
  await expect(page).toHaveURL(/\/admin\/caja\/cierres\/[0-9a-f-]{36}$/);
});

test('cobros: el tipo de venta es el que se eligió al cobrar', async ({ page }) => {
  await page.goto(`/admin/reportes/cobros?${DE_ABRIL}`);
  const tipos = page.getByRole('region', { name: 'Por tipo de venta' });
  await expect(tipos).toContainText('El tipo que se eligió al cobrar cada venta');
  await expect(tipos).not.toContainText('a mano');
});
