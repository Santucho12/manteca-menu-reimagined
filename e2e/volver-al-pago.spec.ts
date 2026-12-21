// Santiago, 2026-12-22 (pedido 244): sin pagar, corregir lo que vino desde la ficha del gasto o
// desde la ventana de pago vuelve, al guardar, a la ventana de pago para terminar de pagarla.
import { expect, test, type Page } from '@playwright/test';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import { SESIONES, esperarHidratacion } from './ayudas';

test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCompras();
test.afterEach(async () => {
  await siembra.borrar();
  siembra = new SiembraDeCompras();
});

/** Una compra por pagar de cuatro bolsas de $50.000, a pagar en 7 días. */
async function cargarCompra(page: Page, proveedorId: string): Promise<string> {
  await siembra.forma(proveedorId);
  await page.goto(`/admin/compras/nueva?proveedor=${proveedorId}`);
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await page.getByRole('button', { name: 'Agregar artículo' }).click();
  await page.getByLabel('Qué', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Cantidad', { exact: true }).fill('4');
  await page.getByLabel('Precio de cada una').fill('50.000');
  await page.getByText('Lo pago el…', { exact: true }).click();
  await page.getByRole('button', { name: 'En 7 días' }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await expect(page.getByRole('link', { name: 'Editar', exact: true })).toBeVisible();
  const { data } = await clienteSecretoDePruebas()
    .from('gastos_por_pagar')
    .select('id')
    .eq('proveedor_id', proveedorId)
    .single();
  return data!.id;
}

test('corregir lo que vino desde la ficha del gasto vuelve a la ventana de pago', async ({
  page,
}) => {
  const proveedor = await siembra.proveedor();
  const porPagarId = await cargarCompra(page, proveedor.id);

  await page.goto(`/admin/gastos/por-pagar/${porPagarId}`);
  await page.getByRole('link', { name: 'Editar la compra' }).click();
  const pago = page.getByRole('dialog', { name: 'Marcar como pago' });
  const cantidad = page.getByLabel('Cantidad', { exact: true });
  await esperarHidratacion(cantidad);
  await cantidad.fill('3');
  await page.getByText('Me dieron una nota de crédito', { exact: true }).click();
  await page.getByRole('button', { name: 'Guardar lo que vino' }).click();

  await expect(page).toHaveURL(new RegExp(`/admin/gastos\\?pagar=${porPagarId}`));
  await expect(pago).toBeVisible();
  await expect(pago).toContainText('$50.000,00 a favor por la nota de crédito de esta compra');
});
