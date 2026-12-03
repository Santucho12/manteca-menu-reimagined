import { expect, test } from '@playwright/test';
import { SESIONES, abrirSeccion } from './ayudas';

test.use({ storageState: SESIONES.admin });

test('al cambiar de sección, la pantalla de carga aparece enseguida', async ({ page }) => {
  await page.goto('/admin');
  // Gastos tarda mas de un segundo en traer sus datos: la carga se ve antes que el titulo.
  // El enlace lleva antes el número de pendientes («13 Gastos»).
  await abrirSeccion(page, 'Gastos');
  await expect(page.getByRole('status', { name: 'Cargando la sección' })).toBeVisible({
    timeout: 1_000,
  });
  await expect(page.getByRole('heading', { name: 'Gastos', level: 1 })).toBeVisible();
});
