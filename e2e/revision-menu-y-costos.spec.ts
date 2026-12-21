// Revisión general de Menú, Costos y Materia prima (Santiago, 2026-12-21, pedido 242).
import { expect, test } from '@playwright/test';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { SiembraDeCostos } from '../tests/costos-de-prueba';
import { borrarMenuDePrueba, sembrarCategoria, sembrarProducto } from '../tests/menu-de-prueba';
import { guardarPreparacion } from '../src/lib/costos/preparaciones';
import { esperarHidratacion, SESIONES } from './ayudas';
import { clienteDe } from './cliente-de';

test.use({ storageState: SESIONES.encargado });

const siembra = new SiembraDeCostos();
const categorias: string[] = [];
test.afterAll(async () => {
  await siembra.borrar();
  await borrarMenuDePrueba(categorias);
});

test('la carta dice el tamaño aunque el producto se venda en uno solo', async ({ page }) => {
  const categoria = await sembrarCategoria({ presentaciones: ['Mediano', 'Grande'] });
  categorias.push(categoria.id);
  const solo = await sembrarProducto(categoria, { precios: [380_000, null] });
  await sembrarProducto(categoria, { precios: [400_000, 520_000] });
  await clienteSecretoDePruebas().from('formas_apagadas').insert({
    local_id: categoria.localId,
    producto_id: solo.id,
    presentacion_id: categoria.presentaciones[1]!.id,
  });
  await page.goto('/');
  const tarjeta = page.getByRole('listitem').filter({ hasText: solo.nombre });
  await expect(tarjeta).toContainText('Mediano');
  await expect(tarjeta).toContainText('$3.800');
  await expect(tarjeta).not.toContainText('Grande');
});

test('una receta sin insumos dice por qué no se guarda', async ({ page }) => {
  const { producto } = await siembra.menu([100_000], ['Unidad']);
  await page.goto(`/admin/costos/productos/${producto.id}`);
  const guardar = page.getByRole('button', { name: 'Guardar receta' }).first();
  await esperarHidratacion(guardar);
  await guardar.click();
  await expect(page.getByText('Agregá al menos un insumo.')).toBeVisible();
});

test('una preparación muestra su insumo desactivado, se desactiva y se vuelve a usar', async ({
  page,
}, info) => {
  const insumo = await siembra.insumo(1_000);
  const nombre = `Relleno ${crypto.randomUUID().slice(0, 8)}`;
  const guardada = await guardarPreparacion(await clienteDe('admin'), {
    id: '',
    nombre,
    unidad: 'unidad',
    rinde: '12',
    renglones: [{ insumoId: insumo.id, cantidad: '500' }],
  });
  if (!guardada.ok) throw new Error(guardada.mensaje);
  siembra.insumos.push(guardada.datos.id);
  await clienteSecretoDePruebas().from('insumos').update({ activo: false }).eq('id', insumo.id);
  await page.goto(`/admin/costos/preparaciones/${guardada.datos.id}`);
  const elegido = page.getByLabel('Insumo 1', { exact: true });
  await esperarHidratacion(elegido);
  await expect(elegido).toHaveValue(insumo.id);
  await expect(elegido.locator('option:checked')).toContainText('(desactivado)');
  await page.getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.getByRole('button', { name: 'Reactivar' })).toBeVisible();
  await page.screenshot({
    path: `e2e/capturas/preparacion-desactivada-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto('/admin/costos/preparaciones');
  const fila = page.getByRole('listitem').filter({ hasText: nombre });
  await expect(fila).toContainText('Desactivada');
  await expect(fila).toContainText('Rinde 12 unidades · 1 insumo');
  await page.goto(`/admin/costos/preparaciones/${guardada.datos.id}`);
  const reactivar = page.getByRole('button', { name: 'Reactivar' });
  await esperarHidratacion(reactivar);
  await reactivar.click();
  await expect(page.getByRole('button', { name: 'Desactivar' })).toBeVisible();
  // Su insumo dice dónde está, aunque no lo use ninguna receta de producto.
  await page.goto(`/admin/materia-prima/${insumo.id}`);
  const uso = page.getByRole('main').getByRole('listitem').filter({ hasText: nombre });
  await expect(uso).toContainText('Preparación');
});
