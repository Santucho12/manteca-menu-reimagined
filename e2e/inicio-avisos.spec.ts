import { expect, test } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { sumarDias } from '../src/lib/reportes/periodos';
import { borrarGastos, sembrarPorPagar } from '../tests/gastos-de-prueba';
import { SESIONES, esperarHidratacion, filasDeProximos } from './ayudas';

test.use({ storageState: SESIONES.admin });

const HOY = diaEnArgentina(new Date());
let porPagar: string[] = [];
test.afterEach(async () => {
  await borrarGastos({ porPagar });
  porPagar = [];
});

test('el aviso de pagos cuenta lo vencido y lleva a Gastos', async ({ page }) => {
  const descripcion = 'Luz vencida de la prueba';
  porPagar.push((await sembrarPorPagar({ vencimiento: sumarDias(HOY, -1), descripcion })).id);
  await page.goto('/admin');
  // Con mas de 4 avisos, el de los pagos puede quedar en Ver todos.
  const verTodos = page.getByRole('button', { name: /Ver todos/ });
  if (await verTodos.isVisible()) {
    await esperarHidratacion(verTodos);
    await verTodos.click();
  }
  await page.getByRole('link', { name: /pagos? vencidos?/ }).click();
  await expect(page).toHaveURL(/\/admin\/gastos/);
  // Próximos pagos es una tabla con «Ver N más» (pedidos 171 y 206).
  await expect((await filasDeProximos(page)).filter({ hasText: descripcion })).toBeVisible();
});
