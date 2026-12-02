import { expect, test } from '@playwright/test';
import { SESIONES } from './ayudas';
import {
  borrarReportes,
  PERIODO_E2E,
  sembrarReportes,
  type SiembraDeReportes,
} from './reportes-de-prueba';

// HALLAZGO #12 de Reportes (docs/verificacion-panel.md): la tarjeta del celular lleva el nombre.

test.use({ storageState: SESIONES.admin });

let siembra: SiembraDeReportes;
test.beforeAll(async () => {
  siembra = await sembrarReportes();
});
test.afterAll(async () => {
  await borrarReportes(siembra);
});

const DE_ABRIL = `desde=${PERIODO_E2E.desde}&hasta=${PERIODO_E2E.hasta}`;
const UN_ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;

for (const [reporte, lista] of [
  // Productos arranca por categoría (pedido 157).
  ['productos', 'Por categoría'],
  ['cobros', 'Por tipo de venta'],
] as const) {
  test(`#12 · en el celular, ${reporte} muestra el nombre y no el id`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'Las tarjetas son del celular');
    await page.goto(`/admin/reportes/${reporte}?${DE_ABRIL}`);
    const filas = page.getByRole('list', { name: lista });
    await expect(filas.getByRole('listitem').first()).toBeVisible();
    await expect(filas).not.toContainText(UN_ID);
  });
}
