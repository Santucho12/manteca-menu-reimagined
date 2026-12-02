import { expect, test } from '@playwright/test';
import { borrarMenuDePrueba, sembrarCategoria, sembrarProducto } from '../tests/menu-de-prueba';
import { SESIONES, esperarHidratacion } from './ayudas';

test.use({ storageState: SESIONES.admin });

let categorias: string[] = [];
test.afterEach(async () => {
  await borrarMenuDePrueba(categorias);
  categorias = [];
});

// Un cafe que no se vende en Mediano: se apaga esa forma y deja de figurar (pedido 132).
test('apagar una forma de venta de un producto la saca del menú', async ({ page }) => {
  const categoria = await sembrarCategoria({ presentaciones: ['Mediano', 'Grande'] });
  categorias.push(categoria.id);
  const cafe = await sembrarProducto(categoria, { precios: [null, 520000] });
  await page.goto(`/admin/menu/productos/${cafe.id}`);
  const mediano = page.getByRole('switch', { name: 'Se vende en Mediano' });
  await esperarHidratacion(mediano);
  await mediano.click();
  await expect(page.getByLabel('Precio de Mediano')).toHaveCount(0);
  await page.getByRole('button', { name: 'Guardar' }).click();
  await page.waitForURL('**/admin/menu');
  // Tabla desde 1024 px y tarjetas más angosto: vale la que esté a la vista.
  const fila = page
    .getByRole('row')
    .or(page.getByRole('listitem'))
    .filter({ hasText: cafe.nombre });
  await expect(fila).toContainText('Grande');
  await expect(fila).not.toContainText('Mediano');
});
