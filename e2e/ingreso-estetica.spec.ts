import { expect, test, type Page } from '@playwright/test';

// El dorado de Manteca, y el más oscuro que se usa para el texto de la etiqueta activa.
const DORADO = 'rgb(191, 160, 66)';
const DORADO_DE_TEXTO = 'rgb(140, 115, 34)';

/** La etiqueta va montada sobre el borde de arriba de su campo. */
async function etiquetaSobreElBorde(page: Page, nombre: string): Promise<void> {
  const campo = await page.getByLabel(nombre, { exact: true }).boundingBox();
  const etiqueta = await page.locator('label').getByText(nombre, { exact: true }).boundingBox();
  expect(etiqueta!.y).toBeLessThan(campo!.y);
  expect(etiqueta!.y + etiqueta!.height).toBeGreaterThan(campo!.y);
}

test('el ingreso: título con la palabra en dorado y las etiquetas sobre el borde', async ({
  page,
}) => {
  await page.goto('/admin/ingresar');
  await expect(page.getByRole('heading', { level: 1, name: 'Ingresar al sistema' })).toBeVisible();
  await expect(page.getByText('sistema', { exact: true })).toHaveCSS('color', DORADO);
  await etiquetaSobreElBorde(page, 'Email');
  await etiquetaSobreElBorde(page, 'Contraseña');
  const boton = page.getByRole('button', { name: 'Ingresar al panel' });
  await expect(boton).toHaveCSS('background-color', DORADO);
});

test('el campo activo se marca en dorado, con su etiqueta', async ({ page }) => {
  await page.goto('/admin/ingresar');
  const email = page.getByLabel('Email');
  await email.focus();
  await expect(email).toHaveCSS('border-top-color', DORADO);
  await expect(page.locator('label').getByText('Email')).toHaveCSS('color', DORADO_DE_TEXTO);
});

test('el logo va solo, sin el lema', async ({ page }) => {
  await page.goto('/admin/ingresar');
  await expect(page.getByRole('img', { name: 'Manteca' })).toBeVisible();
  await expect(page.getByText('Sistema de gestión')).toHaveCount(0);
});

test('el registro lleva la misma estética', async ({ page }) => {
  await page.goto('/admin/registro');
  await expect(page.getByText('cuenta', { exact: true })).toHaveCSS('color', DORADO);
  for (const nombre of ['Nombre', 'Email', 'Contraseña', 'Repetí la contraseña']) {
    await etiquetaSobreElBorde(page, nombre);
  }
});

test('crear cuenta es un botón secundario que lleva al registro, y vuelve', async ({ page }) => {
  await page.goto('/admin/ingresar');
  await page.getByRole('link', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/admin\/registro$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Crear cuenta' })).toBeVisible();
  await page.getByRole('link', { name: 'Ya tengo cuenta' }).click();
  await expect(page).toHaveURL(/\/admin\/ingresar$/);
});
