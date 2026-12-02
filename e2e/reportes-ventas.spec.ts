import { expect, test } from '@playwright/test';
import { SESIONES } from './ayudas';
import {
  borrarReportes,
  PERIODO_E2E,
  sembrarReportes,
  type SiembraDeReportes,
} from './reportes-de-prueba';

// Lo que sumó el pedido 149 en Reportes, Ventas, sobre la siembra de abril de 2018.
test.use({ storageState: SESIONES.admin });

let siembra: SiembraDeReportes;
test.beforeAll(async () => {
  siembra = await sembrarReportes();
});
test.afterAll(async () => {
  await borrarReportes(siembra);
});

const VENTAS = `/admin/reportes/ventas?desde=${PERIODO_E2E.desde}&hasta=${PERIODO_E2E.hasta}`;
const encabezados = (page: import('@playwright/test').Page, tabla: string) =>
  page.getByRole('table', { name: tabla }).getByRole('columnheader');

test('el cartel del gráfico dice el monto y cuántas ventas hubo', async ({ page }) => {
  await page.goto(VENTAS);
  const grafico = page.getByRole('figure', { name: 'Gráfico del período' });
  const caja = (await grafico.boundingBox())!;
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
  await expect(grafico).toContainText(/Monto: \$[\d.]+,\d\d/);
  await expect(grafico).toContainText(/Ventas: \d+/);
});

test.describe('en la computadora', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'computadora', 'Las tablas son de la computadora');
  });

  test('por turno, el ticket promedio y la hora pico son columnas y la parte se llama Representa', async ({
    page,
  }) => {
    await page.goto(VENTAS);
    await expect(encabezados(page, 'Por turno')).toHaveText([
      'Turno',
      'Ventas',
      'Monto',
      'Ticket promedio',
      'Hora pico',
      'Representa',
    ]);
  });

  test('por día: el día de la semana, el mejor día y el ticket', async ({ page }) => {
    await page.goto(VENTAS);
    const tabla = page.getByRole('table', { name: 'Por día' });
    // El 03/04/2018 fue martes.
    await expect(tabla.getByRole('row').filter({ hasText: '03/04/2018' })).toContainText('Martes');
    await expect(tabla).toContainText('Mejor día');
    await expect(encabezados(page, 'Por día')).toHaveText([
      'Día',
      'Ventas',
      'Monto',
      'Ticket promedio',
    ]);
  });

  test('en Cobros la columna también se llama Representa', async ({ page }) => {
    await page.goto(VENTAS.replace('/ventas?', '/cobros?'));
    await expect(encabezados(page, 'Por medio de pago')).toContainText(['Representa']);
    await expect(page.getByRole('main')).not.toContainText('Parte');
  });
});

test('en Cobros, los medios de pago y los tipos de venta van en torta (pedido 150)', async ({
  page,
}) => {
  await page.goto(VENTAS.replace('/ventas?', '/cobros?'));
  for (const grafico of ['Gráfico por medio de pago', 'Gráfico por tipo de venta']) {
    const torta = page.getByRole('figure', { name: grafico });
    await expect(torta.locator('.recharts-pie-sector').first()).toBeVisible();
    await expect(torta.locator('.recharts-bar-rectangle')).toHaveCount(0);
  }
});
