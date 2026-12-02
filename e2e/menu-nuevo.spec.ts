import { expect, test } from '@playwright/test';
import { SESIONES, esperarHidratacion } from './ayudas';

test.use({ storageState: SESIONES.admin });

// El botón se llama Crear desde el rediseño del Menú.
test('un solo botón Crear pregunta si es una categoría o un producto', async ({ page }) => {
  await page.goto('/admin/menu');
  await expect(page.getByRole('link', { name: 'Nueva categoría' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Nuevo producto' })).toHaveCount(0);
  await esperarHidratacion(page.getByRole('button', { name: 'Crear' }));
  await page.getByRole('button', { name: 'Crear' }).click();
  await expect(page.getByRole('menuitem', { name: /Producto/ })).toContainText('Con sus precios');
  await page.getByRole('menuitem', { name: /Categoría/ }).click();
  await expect(page).toHaveURL(/\/admin\/menu\/categorias\/nueva$/);
});

test('desde Crear se llega al producto', async ({ page }) => {
  await page.goto('/admin/menu');
  await esperarHidratacion(page.getByRole('button', { name: 'Crear' }));
  await page.getByRole('button', { name: 'Crear' }).click();
  await page.getByRole('menuitem', { name: /Producto/ }).click();
  await expect(page).toHaveURL(/\/admin\/menu\/productos\/nuevo$/);
});
