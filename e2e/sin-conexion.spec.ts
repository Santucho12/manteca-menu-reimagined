import { expect, test, type Page } from '@playwright/test';
import { borrarAnotados } from '../tests/cierres-de-prueba';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { borrarCategoriasConSusGastos, sembrarCategoriaDeGasto } from '../tests/gastos-de-prueba';
import { SESIONES, elegirEnLaLista, esperarHidratacion } from './ayudas';

// Santiago, 2026-12-22 (pedido 248): sin internet, lo que se carga queda guardado en el equipo y se
// manda solo cuando vuelve la conexión. Antes (pedido 238) solo avisaba que no se había guardado.
// El aviso que queda es el bloque «Guardado en este equipo»: el cartelito se pierde al cambiar de
// pantalla sin internet, que recarga la página.
test.use({ storageState: SESIONES.admin });

let categorias: string[] = [];
const movimientos: string[] = [];
test.afterEach(async ({ page, context }) => {
  // Si la prueba se cortó sin internet, lo guardado no se manda mientras se limpia.
  await page.evaluate(() => localStorage.removeItem('acciones-sin-mandar')).catch(() => undefined);
  await context.setOffline(false);
  await borrarCategoriasConSusGastos(categorias);
  await borrarAnotados(movimientos.splice(0), []);
  categorias = [];
});

const gastosDe = async (categoriaId: string) =>
  (await clienteSecretoDePruebas().from('gastos').select('id').eq('categoria_id', categoriaId))
    .data ?? [];

const retirosCon = async (detalle: string) =>
  (await clienteSecretoDePruebas().from('movimientos_de_caja').select('id').eq('detalle', detalle))
    .data ?? [];

/** Deja la pantalla guardada en el equipo, como si ya se hubiera abierto con internet. */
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

const guardadoEnElEquipo = (page: Page) =>
  page.getByRole('region', { name: 'Guardado en este equipo' });

test('un gasto cargado sin internet se guarda en el equipo y se manda al volver', async ({
  page,
  context,
}) => {
  const { id, nombre } = await sembrarCategoriaDeGasto();
  categorias.push(id);
  await conElTrabajador(page, '/admin/gastos');
  await page.goto('/admin/gastos/nuevo');
  await esperarHidratacion(page.getByLabel('Categoría'));
  await page.getByLabel('Categoría').selectOption({ label: nombre });
  await page.getByLabel('Monto').fill('1.234,50');
  await elegirEnLaLista(page.getByLabel('Medio de pago'), 'Transferencia');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Cargar gasto' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gastos' })).toBeVisible();
  await expect(guardadoEnElEquipo(page)).toContainText(
    '1 cosa guardada en este equipo espera internet',
  );
  await expect(guardadoEnElEquipo(page)).toContainText('Gasto nuevo');
  expect(await gastosDe(id)).toEqual([]);
  await context.setOffline(false);
  await expect.poll(async () => (await gastosDe(id)).length).toBe(1);
  await expect(guardadoEnElEquipo(page)).toBeHidden();
});

test('un retiro anotado sin internet entra al turno cuando vuelve la conexión', async ({
  page,
  context,
}) => {
  const detalle = `Sin conexión ${crypto.randomUUID().slice(0, 8)}`;
  await conElTrabajador(page, '/admin/caja/control');
  const turno = page.getByRole('main');
  await esperarHidratacion(turno.getByRole('button', { name: 'Retiro' }));
  await context.setOffline(true);
  await turno.getByRole('button', { name: 'Retiro' }).click();
  await page.getByLabel('Monto').fill('500');
  await page.getByLabel('Quién retiró').fill(detalle);
  await page.getByRole('button', { name: 'Anotar retiro' }).click();
  await expect(guardadoEnElEquipo(page)).toContainText('Movimiento de la caja');
  await context.setOffline(false);
  await expect.poll(async () => (await retirosCon(detalle)).length).toBe(1);
  movimientos.push(...(await retirosCon(detalle)).map((m) => m.id));
  await expect(guardadoEnElEquipo(page)).toBeHidden();
  await expect(page.getByText(detalle)).toBeVisible();
});
