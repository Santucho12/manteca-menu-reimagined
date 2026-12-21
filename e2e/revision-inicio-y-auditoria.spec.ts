import { expect, test } from '@playwright/test';
import { crearCuentaTemporal, borrarCuentaTemporal } from '../tests/cuentas-temporales';
import { borrarProveedores, sembrarProveedor } from '../tests/proveedores-de-prueba';
import { SESIONES, esperarHidratacion } from './ayudas';

// Pedido 243: Auditoría clara y según el rol, y los números del menú que llegan aparte.
const proveedores: string[] = [];
const cuentas: string[] = [];
test.afterAll(async () => {
  await borrarProveedores(proveedores);
  for (const cuenta of cuentas) await borrarCuentaTemporal(cuenta);
});

test.describe('el encargado en Auditoría', () => {
  test.use({ storageState: SESIONES.encargado });

  test('ve lo que opera, sin las cuentas ni el filtro de Usuarios', async ({ page }, info) => {
    proveedores.push((await sembrarProveedor({ nombre: `Proveedor ${Date.now()}` })).id);
    cuentas.push((await crearCuentaTemporal()).id);
    await page.goto('/admin/auditoria');
    const lista = page.getByRole('list', { name: 'Registros' });
    await expect(lista.getByText('Proveedor cargado').first()).toBeVisible();
    const modulo = page.getByRole('combobox', { name: 'Módulo' });
    await esperarHidratacion(modulo);
    await modulo.click();
    await expect(page.getByRole('option', { name: 'Proveedores', exact: true })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Usuarios', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
    // Tampoco escribiendo la dirección a mano.
    await page.goto('/admin/auditoria?modulo=usuarios');
    await expect(page.getByText('Sin movimientos')).toBeVisible();
    await page.goto('/admin/auditoria');
    await expect(lista).toBeVisible();
    await page.screenshot({ path: `e2e/capturas/auditoria-encargado-${info.project.name}.png` });
  });
});

test.describe('el admin', () => {
  test.use({ storageState: SESIONES.admin });

  test('ve en Auditoría la cuenta que se creó', async ({ page }) => {
    cuentas.push((await crearCuentaTemporal()).id);
    await page.goto('/admin/auditoria?modulo=usuarios');
    await expect(
      page.getByRole('list', { name: 'Registros' }).getByRole('listitem'),
    ).not.toHaveCount(0);
  });

  test('Balance avisa que el último mes está cortado', async ({ page }) => {
    await page.goto('/admin/reportes/resultado?desde=2026-11-01&hasta=2026-11-10');
    await expect(page.getByText('Noviembre, solo hasta el 10/11.')).toBeVisible();
  });
});
