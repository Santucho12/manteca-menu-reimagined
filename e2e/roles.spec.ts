import { expect, test } from '@playwright/test';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { borrarCategoriasConSusGastos, sembrarCategoriaDeGasto } from '../tests/gastos-de-prueba';
import { SESIONES, elegirEnLaLista, esperarHidratacion, esperarQueEntre } from './ayudas';

// El encargado opera el local: todo menos Reportes, Usuarios, la plata del mes, los recargos y los
// ajustes del sistema (Santiago, 2026-12-18, pedido 231).
test.use({ storageState: SESIONES.encargado });

let categorias: string[] = [];
test.afterEach(async () => {
  await borrarCategoriasConSusGastos(categorias);
  categorias = [];
});

test('su Inicio es lo que hay que atender, sin la plata del mes', async ({ page }) => {
  await page.goto('/admin');
  await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();
  await expect(page.getByText('Lo que hay que atender para comenzar el día.')).toBeVisible();
  await expect(page.getByText('Ventas del mes')).toHaveCount(0);
});

test('no ve Reportes ni Usuarios, y esas direcciones lo devuelven al Inicio', async ({
  page,
}, info) => {
  // La barra sale de la misma lista en los dos tamaños: en la computadora se ve entera. El número
  // de la insignia va antes del nombre.
  if (info.project.name === 'computadora') {
    await page.goto('/admin');
    const panel = page.getByRole('navigation', { name: 'Panel' });
    await expect(panel.getByRole('link', { name: /Gastos$/ })).toHaveCount(1);
    await expect(panel.getByRole('link', { name: /Reportes/ })).toHaveCount(0);
    await expect(panel.getByRole('link', { name: /Usuarios/ })).toHaveCount(0);
  }
  for (const ruta of ['/admin/reportes', '/admin/usuarios', '/admin/costos/ajustes']) {
    await page.goto(ruta);
    await expect(page).toHaveURL(/\/admin$/);
  }
});

test('ve Costos sin recargos, y ninguna pantalla le ofrece los ajustes', async ({ page }) => {
  await page.goto('/admin/costos');
  await expect(page.getByText('Con costo', { exact: true })).toBeVisible();
  await expect(page.getByText('Recargo', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Recargos y packaging' })).toHaveCount(0);
  await page.goto('/admin/ventas');
  await expect(page.getByText('Cobrado', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Tipos de venta' })).toHaveCount(0);
  await page.goto('/admin/caja/control');
  await expect(page.getByRole('heading', { level: 1, name: 'Control de cierres' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ajustes de caja' })).toHaveCount(0);
  await page.goto('/admin/gastos');
  await expect(page.getByRole('heading', { level: 1, name: 'Gastos' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Categorías' })).toHaveCount(0);
});

test('carga un gasto', async ({ page }) => {
  const { id, nombre } = await sembrarCategoriaDeGasto();
  categorias.push(id);
  await page.goto('/admin/gastos/nuevo');
  await esperarHidratacion(page.getByRole('button', { name: 'Cargar gasto' }));
  await page.getByLabel('Categoría').selectOption({ label: nombre });
  await page.getByLabel('Monto').fill('1.234,50');
  await elegirEnLaLista(page.getByLabel('Medio de pago'), 'Transferencia');
  await page.getByRole('button', { name: 'Cargar gasto' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gastos' })).toBeVisible();
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select('monto_centavos')
    .eq('categoria_id', id);
  expect(data).toEqual([{ monto_centavos: 123450 }]);
});

test('guarda las capturas del encargado', async ({ page }, info) => {
  for (const nombre of ['inicio', 'costos'] as const) {
    await page.goto(nombre === 'inicio' ? '/admin' : '/admin/costos');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    if (nombre === 'costos') await esperarQueEntre(page, 'Con costo');
    await page.evaluate(() => document.fonts.ready);
    const archivo = `e2e/capturas/encargado-${nombre}-${info.project.name}.png`;
    await page.screenshot({ path: archivo, fullPage: true });
  }
});
