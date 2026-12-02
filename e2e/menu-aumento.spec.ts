import { expect, test, type Page } from '@playwright/test';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { borrarMenuDePrueba, sembrarCategoria, sembrarProducto } from '../tests/menu-de-prueba';
import { SESIONES, aviso, esperarHidratacion } from './ayudas';

test.use({ storageState: SESIONES.admin });

let categorias: string[] = [];
test.afterEach(async () => {
  await borrarMenuDePrueba(categorias);
  categorias = [];
});

// Los cambios son una tabla desde 1024 px y tarjetas más angosto: vale la que esté a la vista.
const cambios = (page: Page) =>
  page
    .getByRole('table', { name: 'Cambios de precio' })
    .or(page.getByRole('list', { name: 'Cambios de precio' }));
const filaDeCambio = (page: Page, texto: string) =>
  cambios(page).getByRole('row').or(cambios(page).getByRole('listitem')).filter({ hasText: texto });

async function prepararAumento(page: Page, categoria: string, porcentaje: string) {
  await page.goto('/admin/menu/aumento');
  await esperarHidratacion(page.getByLabel('Alcance'));
  await page.getByLabel('Alcance').selectOption({ label: categoria });
  await page.getByLabel('Porcentaje').fill(porcentaje);
  await page.getByRole('button', { name: 'Ver cambios' }).click();
}

test('muestra los cambios, ocultos incluidos, y los aplica', async ({ page }) => {
  const categoria = await sembrarCategoria({ compartidos: [300000] });
  categorias.push(categoria.id);
  const oculto = await sembrarProducto(categoria, { visible: false, precios: [500000] });
  await prepararAumento(page, categoria.nombre, '10');
  const paraTodos = filaDeCambio(page, 'precio para todos');
  await expect(paraTodos).toContainText(/\$3\.000[\s\S]*\$3\.300/);
  await expect(filaDeCambio(page, oculto.nombre)).toContainText('Oculto');
  // En el celular el precio nuevo no puede quedar escondido detrás de un desplazamiento.
  await expect(paraTodos.getByText(/\$3\.300/)).toBeInViewport();
  await page.getByRole('button', { name: 'Aplicar aumento' }).click();
  await expect(page.getByText('Listo: se actualizaron 2 precios.')).toBeVisible();
  // Sin Fudo no queda nada para pasar a mano (pedido 89).
  await expect(page.getByRole('table', { name: 'Pasalos a Fudo' })).toHaveCount(0);
  await page.goto('/admin/menu');
  // Tabla desde 1024 px y tarjetas más angosto: vale la que esté a la vista.
  const fila = page.getByRole('row').or(page.getByRole('listitem'));
  await expect(fila.filter({ hasText: oculto.nombre })).toContainText('$5.500');
});

test('un doble clic en aplicar aplica una sola vez y avisa que salio bien', async ({ page }) => {
  const categoria = await sembrarCategoria({ compartidos: [300000] });
  categorias.push(categoria.id);
  await prepararAumento(page, categoria.nombre, '10');
  await page.getByRole('button', { name: 'Aplicar aumento' }).dblclick();
  await expect(page.getByText('Listo: se actualizaron 1 precios.')).toBeVisible();
  await expect(aviso(page).filter({ hasText: 'cambiaron' })).toHaveCount(0);
  const { data } = await clienteSecretoDePruebas()
    .from('precios')
    .select('monto_centavos')
    .eq('presentacion_id', categoria.presentaciones[0]!.id)
    .single();
  expect(data?.monto_centavos).toBe(330000);
});

test('si un precio cambia despues de ver los cambios, no aplica nada', async ({ page }) => {
  const categoria = await sembrarCategoria({ compartidos: [300000] });
  categorias.push(categoria.id);
  await prepararAumento(page, categoria.nombre, '10');
  await expect(cambios(page)).toBeVisible();
  await clienteSecretoDePruebas()
    .from('precios')
    .update({ monto_centavos: 310000 })
    .eq('presentacion_id', categoria.presentaciones[0]!.id);
  await page.getByRole('button', { name: 'Aplicar aumento' }).click();
  await expect(aviso(page)).toHaveText(
    'Los precios cambiaron mientras mirabas. Revisá los cambios de nuevo.',
  );
});

test('explica un porcentaje fuera de los limites', async ({ page }) => {
  const categoria = await sembrarCategoria();
  categorias.push(categoria.id);
  await prepararAumento(page, categoria.nombre, '300');
  await expect(page.getByLabel('Porcentaje')).toHaveAccessibleDescription(
    'El porcentaje va de -50 a 200, y no puede ser 0.',
  );
});

test('cambiar el porcentaje descarta la vista previa', async ({ page }) => {
  const categoria = await sembrarCategoria({ compartidos: [300000] });
  categorias.push(categoria.id);
  await prepararAumento(page, categoria.nombre, '10');
  await expect(page.getByRole('button', { name: 'Aplicar aumento' })).toBeVisible();
  await page.getByLabel('Porcentaje').fill('20');
  await expect(page.getByRole('button', { name: 'Aplicar aumento' })).toHaveCount(0);
});

test('guarda una captura del aumento', async ({ page }, info) => {
  const categoria = await sembrarCategoria({ compartidos: [300000] });
  categorias.push(categoria.id);
  await sembrarProducto(categoria, { precios: [450000] });
  await prepararAumento(page, categoria.nombre, '10');
  await expect(cambios(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `e2e/capturas/menu-aumento-${info.project.name}.png`,
    fullPage: true,
  });
});
