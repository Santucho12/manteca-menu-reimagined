import { expect, test } from '@playwright/test';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import { SiembraDeCostos } from '../tests/costos-de-prueba';
import { esperarHidratacion, SESIONES } from './ayudas';

// Los avisos de Materia prima en Inicio (Santiago, 2026-11-26, pedido 120).
test.use({ storageState: SESIONES.admin });

const compras = new SiembraDeCompras();
const costos = new SiembraDeCostos();
test.afterAll(async () => {
  await costos.borrar();
  await compras.borrar();
});

test('avisa un insumo desactivado que sigue en una receta y lleva a verlo', async ({ page }) => {
  const proveedor = await compras.proveedor();
  const forma = await compras.forma(proveedor.id);
  await costos.desactivadoEnReceta(forma.insumoId);
  await page.goto('/admin');
  // Van al final de la lista: con mas de 4 avisos hay que abrir Ver todos.
  const verTodos = page.getByRole('button', { name: /Ver todos/ });
  if (await verTodos.isVisible()) {
    await esperarHidratacion(verTodos);
    await verTodos.click();
  }
  const aviso = page.getByRole('link', { name: /desactivad/ }).last();
  await esperarHidratacion(aviso);
  await aviso.click();
  await expect(page).toHaveURL(/materia-prima/);
});

test('el filtro Sin precio en recetas se puede quitar', async ({ page }) => {
  await page.goto('/admin/materia-prima?sin_precio=1');
  await expect(page.getByRole('heading', { name: 'Sin precio en recetas' })).toBeVisible();
  await page.getByRole('link', { name: 'Quitar «Sin precio en recetas»' }).click();
  await expect(page).toHaveURL(/\/admin\/materia-prima$/);
});
