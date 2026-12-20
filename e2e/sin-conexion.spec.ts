import { expect, test } from '@playwright/test';
import { SIN_INTERNET } from '../src/lib/formularios/mensajesDeConexion';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { borrarCategoriasConSusGastos, sembrarCategoriaDeGasto } from '../tests/gastos-de-prueba';
import { SESIONES, aviso, elegirEnLaLista, esperarHidratacion } from './ayudas';

test.use({ storageState: SESIONES.admin });

let categorias: string[] = [];
test.afterEach(async () => {
  await borrarCategoriasConSusGastos(categorias);
  categorias = [];
});

const gastosDe = async (categoriaId: string) =>
  (await clienteSecretoDePruebas().from('gastos').select('id').eq('categoria_id', categoriaId))
    .data ?? [];

// Santiago, 2026-12-20 (pedido 238): sin internet, Cargar gasto no hacía nada y no decía por qué.
test('sin internet avisa que no se guardó, y con internet guarda lo mismo', async ({
  page,
  context,
}) => {
  const { id, nombre } = await sembrarCategoriaDeGasto();
  categorias.push(id);
  await page.goto('/admin/gastos/nuevo');
  await esperarHidratacion(page.getByLabel('Categoría'));
  await page.getByLabel('Categoría').selectOption({ label: nombre });
  await page.getByLabel('Monto').fill('1.234,50');
  await elegirEnLaLista(page.getByLabel('Medio de pago'), 'Transferencia');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Cargar gasto' }).click();
  await expect(aviso(page)).toHaveText(SIN_INTERNET);
  await expect(page.getByLabel('Monto')).toHaveValue('1.234,50');
  expect(await gastosDe(id)).toEqual([]);
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Cargar gasto' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gastos' })).toBeVisible();
  expect(await gastosDe(id)).toHaveLength(1);
});
