import { expect, test, type Page } from '@playwright/test';
import {
  borrarInsumos,
  idsDeInsumosLlamados,
  nombreDeInsumo,
  sembrarFormaDeCompra,
  sembrarInsumo,
} from '../tests/materia-prima-de-prueba';
import { borrarProveedores, sembrarProveedor } from '../tests/proveedores-de-prueba';
import { SESIONES } from './ayudas';

test.use({ storageState: SESIONES.admin });

let nombres: string[] = [];
let proveedores: string[] = [];
test.afterEach(async () => {
  await borrarInsumos(await idsDeInsumosLlamados(nombres));
  await borrarProveedores(proveedores);
  nombres = [];
  proveedores = [];
});

function nuevoNombre(): string {
  const nombre = nombreDeInsumo();
  nombres.push(nombre);
  return nombre;
}

async function cargarInsumo(page: Page, nombre: string) {
  await page.goto('/admin/materia-prima/nuevo');
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByLabel('En qué se mide').selectOption({ label: 'Gramos' });
  await page.getByRole('button', { name: 'Cargar y seguir' }).click();
}

function fila(page: Page, nombre: string) {
  return page.getByRole('listitem').filter({ hasText: nombre });
}

// Dos pasos: el insumo y en qué presentaciones llega, varias de una vez (pedidos 113 y 114).
test('carga un insumo en dos pasos, con dos formas de compra', async ({ page }) => {
  const nombre = nuevoNombre();
  await cargarInsumo(page, nombre);
  await expect(page.getByText(/^Paso 2 de 2/)).toBeVisible();
  await page.getByLabel('Cómo se compra').fill('Bolsa de 25 kg');
  await page.getByLabel('Cuánto trae, en gramos').fill('25.000');
  await page.getByRole('button', { name: 'Agregar otra' }).click();
  await page.getByLabel('Cómo se compra').nth(1).fill('Bolsa de 50 kg');
  await page.getByLabel('Cuánto trae, en gramos').nth(1).fill('50.000');
  await page.getByRole('button', { name: 'Agregar 2 formas de compra' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  const formas = page.getByRole('list', { name: 'Formas de compra' }).getByRole('listitem');
  await expect(formas).toHaveCount(2);
  await expect(formas.first()).toContainText('Ningún proveedor');
});

test('el segundo paso se puede saltar', async ({ page }) => {
  const nombre = nuevoNombre();
  await cargarInsumo(page, nombre);
  await page.getByRole('link', { name: 'Saltar por ahora' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
});

test('avisa si ya tiene una forma de compra casi igual', async ({ page }) => {
  const insumo = await sembrarInsumo({ nombre: nuevoNombre() });
  await sembrarFormaDeCompra({ insumoId: insumo.id, localId: insumo.local_id });
  await page.goto(`/admin/materia-prima/${insumo.id}/formas/nueva`);
  await page.getByLabel('Cómo se compra').fill('bolsa 25kg');
  await expect(page.getByRole('status')).toContainText('Ya tiene «Bolsa de 25 kg»');
});

test('desde el proveedor suma lo que le compra, y su precio llega al insumo', async ({ page }) => {
  const insumo = await sembrarInsumo({ nombre: nuevoNombre() });
  await sembrarFormaDeCompra({
    insumoId: insumo.id,
    localId: insumo.local_id,
    proveedorId: null,
    precioCentavos: null,
  });
  const proveedor = await sembrarProveedor();
  proveedores.push(proveedor.id);
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await page.getByRole('link', { name: 'Agregar' }).click();
  await page
    .getByLabel('Qué le comprás')
    .selectOption({ label: `${insumo.nombre} · Bolsa de 25 kg` });
  await page.getByLabel('Precio de referencia').fill('35.000');
  await page.getByRole('button', { name: 'Agregar', exact: true }).click();
  const suyas = page.getByRole('list', { name: 'Qué le comprás' }).getByRole('listitem');
  await expect(suyas).toContainText('$35.000,00');
  await expect(suyas).toContainText('Precio de referencia');
  await page.goto(`/admin/materia-prima/${insumo.id}`);
  await expect(page.getByText('$1.400,00 el kg').first()).toBeVisible();
  await expect(
    page.getByText(`${proveedor.nombre} · $35.000,00 · Precio de referencia`),
  ).toBeVisible();
});

test('un nombre repetido avisa y deja cargarlo igual', async ({ page }) => {
  const nombre = nuevoNombre();
  await sembrarInsumo({ nombre });
  await cargarInsumo(page, nombre.toUpperCase());
  nombres.push(nombre.toUpperCase());
  await expect(
    page.getByText(`Ya hay un insumo llamado ${nombre}. ¿Lo cargás igual?`),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cargar igual' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre.toUpperCase() })).toBeVisible();
});

test('explica un contenido que no se entiende', async ({ page }) => {
  const insumo = await sembrarInsumo({ nombre: nuevoNombre(), unidad: 'unidad' });
  await page.goto(`/admin/materia-prima/${insumo.id}/formas/nueva`);
  await page.getByLabel('Cómo se compra').fill('Maple');
  await page.getByLabel('Cuánto trae, en unidades').fill('treinta');
  await page.getByRole('button', { name: 'Agregar forma de compra' }).click();
  await expect(page.getByLabel('Cuánto trae, en unidades')).toHaveAccessibleDescription(
    'Escribí cuánto trae, con coma para los decimales: 25.000 o 1,5.',
  );
});

test('edita, desactiva y reactiva un insumo', async ({ page }) => {
  const nombre = nuevoNombre();
  const insumo = await sembrarInsumo({ nombre });
  await page.goto(`/admin/materia-prima/${insumo.id}`);
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Observaciones').fill('Del molino de siempre');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Del molino de siempre')).toBeVisible();
  await page.getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.getByText('Desactivado', { exact: true })).toBeVisible();
  await page.goto(`/admin/materia-prima?q=${encodeURIComponent(nombre)}`);
  await expect(fila(page, nombre)).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver desactivados' }).click();
  await fila(page, nombre).getByRole('link', { name: nombre }).click();
  await page.getByRole('button', { name: 'Reactivar' }).click();
  await expect(page.getByRole('button', { name: 'Desactivar' })).toBeVisible();
});

test('cambia una forma de compra y la desactiva', async ({ page }) => {
  const insumo = await sembrarInsumo({ nombre: nuevoNombre() });
  await sembrarFormaDeCompra({ insumoId: insumo.id, localId: insumo.local_id });
  await page.goto(`/admin/materia-prima/${insumo.id}`);
  await page.getByRole('link', { name: 'Bolsa de 25 kg' }).click();
  await page.getByLabel('Cómo se compra').fill('Bolsa de 25 kilos');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await page.getByRole('link', { name: 'Bolsa de 25 kilos' }).click();
  await page.getByRole('button', { name: 'Desactivar' }).click();
  await page.getByRole('link', { name: `Volver a ${insumo.nombre}` }).click();
  await expect(page.getByText('Sin precio').first()).toBeVisible();
});

test('guarda capturas de la lista y la ficha', async ({ page }, info) => {
  const insumo = await sembrarInsumo({ nombre: nuevoNombre() });
  await sembrarFormaDeCompra({ insumoId: insumo.id, localId: insumo.local_id });
  await page.goto('/admin/materia-prima');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `e2e/capturas/materia-prima-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto(`/admin/materia-prima/${insumo.id}`);
  await page.screenshot({
    path: `e2e/capturas/insumo-${info.project.name}.png`,
    fullPage: true,
  });
});

for (const rol of ['caja', 'invitado'] as const) {
  test.describe(`con la sesion de ${rol}`, () => {
    test.use({ storageState: SESIONES[rol] });

    test('no entra a materia prima', async ({ page }) => {
      await page.goto('/admin/materia-prima');
      await expect(page).toHaveURL(/\/admin$/);
    });
  });
}
