import { expect, test, type Page } from '@playwright/test';
import { SESIONES } from './ayudas';

// Una dirección que no existe decía «404 This page could not be found», en inglés (pedido 238).
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'computadora', 'El texto no depende del tamaño');
});

async function esperarLaPaginaQueNoEsta(page: Page, ruta: string) {
  const respuesta = await page.goto(ruta);
  expect(respuesta?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'No encontramos esta página' }),
  ).toBeVisible();
  await expect(page.getByText('This page could not be found')).toHaveCount(0);
}

test('en la carta, una dirección que no existe lleva al menú', async ({ page }) => {
  await esperarLaPaginaQueNoEsta(page, '/no-existe');
  await expect(page.getByRole('link', { name: 'Ver el menú' })).toHaveAttribute('href', '/');
});

test.describe('en el panel', () => {
  test.use({ storageState: SESIONES.admin });

  test('una dirección que no existe vuelve al panel', async ({ page }) => {
    await esperarLaPaginaQueNoEsta(page, '/admin/caja/cierres');
    const vuelta = page.getByRole('link', { name: 'Volver al panel' });
    await expect(vuelta).toHaveAttribute('href', '/admin');
    await vuelta.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();
  });
});
