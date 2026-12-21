import { expect, test } from '@playwright/test';

// Al pasar la carta por WhatsApp no salía ninguna foto: la página no decía cuál mostrar (pedido 238).
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'computadora', 'Las etiquetas no dependen del tamaño');
});

const etiqueta = (propiedad: string) => `meta[property="${propiedad}"]`;

test('al compartir la carta, va su foto', async ({ page, request }) => {
  await page.goto('/');
  const foto = page.locator(etiqueta('og:image'));
  // En desarrollo Next la arma con el servidor local; publicada, con metadataBase: la de la carta.
  await expect(foto).toHaveAttribute('content', /^https?:\/\/[^/]+\/opengraph-image[^/]*\.jpg/);
  const direccion = await foto.getAttribute('content');
  await expect(page.locator(etiqueta('og:image:width'))).toHaveAttribute('content', '1200');
  await expect(page.locator(etiqueta('og:image:height'))).toHaveAttribute('content', '630');
  await expect(page.locator(etiqueta('og:image:alt'))).toHaveAttribute('content', /Manteca/);

  const { pathname, search } = new URL(direccion!);
  const imagen = await request.get(pathname + search);
  expect(imagen.status()).toBe(200);
  expect(imagen.headers()['content-type']).toBe('image/jpeg');
  // WhatsApp deja de mostrar la foto si pesa mucho: se mantiene liviana.
  expect((await imagen.body()).length).toBeLessThan(300_000);
});

test('el panel no la comparte', async ({ page }) => {
  await page.goto('/admin/ingresar');
  await expect(page.locator(etiqueta('og:image'))).toHaveCount(0);
});
