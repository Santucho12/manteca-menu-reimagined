import { expect, test, type Page } from '@playwright/test';
import { SESIONES } from './ayudas';

// Santiago, 2026-12-22 (pedido 247): sin internet, el panel vuelve a abrir lo que ya se abrió en
// el equipo, con un aviso arriba. Lo que nunca se abrió lo dice, y Salir borra lo guardado.
// Con el encargado: la ventana del cierre que falte solo aparece en Vender y no tapa la pantalla.
test.use({ storageState: SESIONES.encargado });

const NUNCA_ABIERTA = 'Esta pantalla todavía no se abrió con internet en este equipo';

/** Espera al trabajador del navegador; la primera carga no pasó por él y se recarga. */
async function conElTrabajador(page: Page, ruta: string) {
  await page.goto(ruta);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);
}

test.afterEach(async ({ context }) => {
  await context.setOffline(false);
});

test('se corta con la pantalla abierta: avisa desde cuándo', async ({ page, context }) => {
  await conElTrabajador(page, '/admin/ventas');
  await context.setOffline(true);
  await expect(page.getByRole('status', { name: 'Sin conexión' })).toContainText(
    /Sin conexión desde las \d\d:\d\d\./,
  );
});

test('sin internet vuelve a abrir lo que ya se abrió, y lo que no, lo dice', async ({
  page,
  context,
}) => {
  await conElTrabajador(page, '/admin/gastos');
  await page.goto('/admin/ventas');
  await expect(page.getByRole('heading', { level: 1, name: 'Ventas' })).toBeVisible();
  await context.setOffline(true);
  await page.goto('/admin/gastos');
  await expect(page.getByRole('heading', { level: 1, name: 'Gastos' })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Sin conexión' })).toContainText(
    /Sin conexión: lo que ves es de las \d\d:\d\d\./,
  );
  // De una pantalla a otra por su enlace, como lo toca una persona.
  await page
    .getByRole('navigation', { name: 'Panel' })
    .getByRole('link', { name: 'Ventas' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ventas' })).toBeVisible();
  await page.goto('/admin/proveedores');
  await expect(page.getByText(NUNCA_ABIERTA)).toBeVisible();
});

test('después de Salir, sin internet no queda nada guardado', async ({ page, context }) => {
  await conElTrabajador(page, '/admin/ventas');
  await page.getByRole('button', { name: 'Salir' }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/admin\/ingresar/);
  // El código del ingreso se vuelve a guardar; las pantallas del panel no.
  await expect
    .poll(() =>
      page.evaluate(async () => Boolean(await caches.match('/admin/ventas', { ignoreVary: true }))),
    )
    .toBe(false);
  await context.setOffline(true);
  await page.goto('/admin/ventas');
  await expect(page.getByText(NUNCA_ABIERTA)).toBeVisible();
});
