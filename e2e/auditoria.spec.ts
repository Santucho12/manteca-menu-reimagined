import { expect, test } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import {
  borrarCategoriasConSusGastos,
  sembrarCategoriaDeGasto,
  sembrarGasto,
} from '../tests/gastos-de-prueba';
import { borrarMenuDePrueba, sembrarCategoria, sembrarProducto } from '../tests/menu-de-prueba';
import { borrarProveedores, sembrarProveedor } from '../tests/proveedores-de-prueba';
import { SESIONES, esperarNoEncontrado, esperarHidratacion } from './ayudas';

test.use({ storageState: SESIONES.admin });

const HOY = diaEnArgentina(new Date());
let categorias: string[] = [];
let proveedores: string[] = [];
let menu: string[] = [];
test.afterEach(async () => {
  await borrarCategoriasConSusGastos(categorias);
  await borrarProveedores(proveedores);
  await borrarMenuDePrueba(menu);
  categorias = [];
  proveedores = [];
  menu = [];
});

async function categoria() {
  const sembrada = await sembrarCategoriaDeGasto();
  categorias.push(sembrada.id);
  return sembrada;
}

test('el cambio de un gasto se ve con nombres y pesos, y lleva al gasto', async ({ page }) => {
  const antes = await categoria();
  const despues = await categoria();
  const gasto = await sembrarGasto({ categoriaId: antes.id, fecha: HOY, montoCentavos: 50000 });
  await page.goto(`/admin/gastos/${gasto.id}`);
  await esperarHidratacion(page.getByRole('combobox', { name: 'Categoría' }));
  await page.getByRole('combobox', { name: 'Categoría' }).selectOption({ label: despues.nombre });
  await page.getByLabel('Monto').fill('600');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(/\/admin\/gastos$/);
  // Ya no hay filtro de acción: cada movimiento dice qué le pasó al dato («Gasto modificado»).
  await page.goto('/admin/auditoria');
  await page.getByRole('combobox', { name: 'Módulo' }).click();
  await page.getByRole('option', { name: 'Gastos', exact: true }).click();
  await expect(page).toHaveURL(/modulo=gastos/);
  const registro = page
    .getByRole('list', { name: 'Registros' })
    .getByRole('listitem')
    .filter({ hasText: 'Gasto modificado' })
    .first();
  await expect(registro).toContainText('Prueba Admin · Gastos');
  await registro.getByRole('link', { name: 'Ver detalle' }).click();
  // El detalle resuelve nombres en la base: con la maquina cargada tarda mas que la espera comun.
  await expect(page).toHaveURL(/\/admin\/auditoria\/\d+$/, { timeout: 15_000 });
  const hecho = page.getByRole('region', { name: 'Qué se hizo' });
  await expect(hecho).toContainText(`Categoría de ${antes.nombre} a ${despues.nombre}`);
  await expect(hecho).toContainText('Monto de $500,00 a $600,00');
  await page.getByRole('link', { name: 'Ver el dato' }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/gastos/${gasto.id}$`));
});

test('filtra lo del sistema y explica que no hay nada', async ({ page }) => {
  const proveedor = await sembrarProveedor();
  proveedores.push(proveedor.id);
  await page.goto('/admin/auditoria?persona=sistema&modulo=proveedores');
  const registro = page
    .getByRole('list', { name: 'Registros' })
    .getByRole('listitem')
    .filter({ hasText: proveedor.nombre })
    .first();
  await expect(registro).toContainText('Proveedor cargado');
  await expect(registro).toContainText('El sistema · Proveedores');
  await page.goto('/admin/auditoria?desde=2001-01-01&hasta=2001-01-02');
  await expect(page.getByText('No hay nada con esos filtros.')).toBeVisible();
});

test('las fichas dicen quien cargo el dato y cuando', async ({ page }) => {
  const { id } = await categoria();
  const gasto = await sembrarGasto({ categoriaId: id, fecha: HOY });
  await page.goto(`/admin/gastos/${gasto.id}`);
  await expect(
    page.getByText(/^Cargado por El sistema el \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/),
  ).toBeVisible();
  const proveedor = await sembrarProveedor();
  proveedores.push(proveedor.id);
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await expect(page.getByText(/^Cargado por El sistema el /)).toBeVisible();
  const delMenu = await sembrarCategoria();
  menu.push(delMenu.id);
  const producto = await sembrarProducto(delMenu);
  await page.goto(`/admin/menu/productos/${producto.id}`);
  await expect(page.getByText(/^Cargado por El sistema el /)).toBeVisible();
});

test('un registro que no existe da 404', async ({ page }) => {
  await page.goto('/admin/auditoria/abc');
  await esperarNoEncontrado(page);
});

test('guarda capturas de la lista y el detalle', async ({ page }, info) => {
  const { id } = await categoria();
  await sembrarGasto({ categoriaId: id, fecha: HOY });
  await page.goto('/admin/auditoria?modulo=gastos');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `e2e/capturas/auditoria-${info.project.name}.png`,
    fullPage: true,
  });
  await page
    .getByRole('list', { name: 'Registros' })
    .getByRole('link', { name: 'Ver detalle' })
    .first()
    .click();
  // El detalle abre con «Quién y cuándo»; resuelve nombres en la base y puede tardar.
  await expect(page.getByRole('region', { name: 'Quién y cuándo' })).toBeVisible({
    timeout: 15_000,
  });
  await page.screenshot({
    path: `e2e/capturas/auditoria-registro-${info.project.name}.png`,
    fullPage: true,
  });
});

for (const rol of ['caja', 'invitado'] as const) {
  test.describe(`con la sesion de ${rol}`, () => {
    test.use({ storageState: SESIONES[rol] });

    test('no entra a la auditoria', async ({ page }) => {
      await page.goto('/admin/auditoria');
      await expect(page).toHaveURL(/\/admin$/);
    });
  });
}
