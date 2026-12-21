// Santiago, 2026-12-10 (pedido 221): preparaciones, recetas dentro de recetas.
import { expect, test } from '@playwright/test';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { SiembraDeCostos } from '../tests/costos-de-prueba';
import { esperarHidratacion, SESIONES } from './ayudas';

test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCostos();
test.afterEach(async () => {
  await siembra.borrar();
  siembra = new SiembraDeCostos();
});

test('arma una preparación en Costos y la lista dice lo que cuesta el kilo', async ({ page }) => {
  // Un insumo a $10 el gramo: 500 g que rinden 1.000 g dan $5 el gramo.
  const insumo = await siembra.insumo(1_000);
  const nombre = `Crema ${crypto.randomUUID().slice(0, 8)}`;
  await page.goto('/admin/costos');
  await page.getByRole('link', { name: 'Preparaciones' }).click();
  await page.getByRole('link', { name: 'Nueva preparación' }).click();
  await esperarHidratacion(page.getByRole('button', { name: 'Agregar insumo' }));
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByLabel('Se mide en').selectOption('g');
  await page.getByLabel('Rinde').fill('1000');
  await page.getByRole('button', { name: 'Agregar insumo' }).click();
  await page.getByLabel('Insumo 1', { exact: true }).selectOption(insumo.id);
  await page.getByLabel('Cantidad').fill('500');
  await page.getByRole('button', { name: 'Guardar preparación' }).click();
  const fila = page.getByRole('listitem').filter({ hasText: nombre });
  await expect(fila).toContainText('$5.000,00 el kg');
  const { data } = await clienteSecretoDePruebas()
    .from('insumos')
    .select('id')
    .eq('nombre', nombre)
    .single();
  siembra.insumos.push(data!.id);
});
