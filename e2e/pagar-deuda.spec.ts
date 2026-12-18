// Santiago, 2026-12-17 (pedido 227): pagarle a un proveedor varias facturas juntas o un monto.
import { expect, test } from '@playwright/test';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import { borrarGastos, sembrarPorPagar } from '../tests/gastos-de-prueba';
import { SESIONES, elegirEnLaLista, esperarHidratacion } from './ayudas';

test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCompras();
let proveedorId = '';
test.afterEach(async () => {
  const secreto = clienteSecretoDePruebas();
  const [gastos, porPagar] = await Promise.all([
    secreto.from('gastos').select('id').eq('proveedor_id', proveedorId),
    secreto.from('gastos_por_pagar').select('id').eq('proveedor_id', proveedorId),
  ]);
  await borrarGastos({
    gastos: (gastos.data ?? []).map((g) => g.id),
    porPagar: (porPagar.data ?? []).map((p) => p.id),
  });
  await siembra.borrar();
  siembra = new SiembraDeCompras();
});

async function tresFacturas() {
  proveedorId = (await siembra.proveedor()).id;
  for (const dia of [1, 2, 3])
    await sembrarPorPagar({
      proveedorId,
      categoria: 'Mercadería',
      montoCentavos: 15_000_000,
      vencimiento: `2099-01-0${dia}`,
      descripcion: `Factura ${dia}`,
    });
}

test('le paga un monto y lo que falta queda por pagar', async ({ page }) => {
  await tresFacturas();
  await page.goto(`/admin/proveedores/${proveedorId}`);
  const abrir = page.getByRole('button', { name: 'Pagar deuda' });
  await esperarHidratacion(abrir);
  await abrir.click();
  const ventana = page.getByRole('dialog', { name: 'Pagar deuda' });
  await expect(ventana.getByLabel('Cuánto pagás')).toHaveValue('450.000');
  await ventana.getByLabel('Cuánto pagás').fill('350.000');
  await expect(ventana).toContainText(
    'Pagás 2 enteras y $50.000,00 de la tercera. Le quedan $100.000,00.',
  );
  await elegirEnLaLista(ventana.getByLabel('Medio de pago'), 'Transferencia');
  await ventana.getByRole('button', { name: 'Anotar el pago' }).click();
  await expect(page.getByText('Pago anotado')).toBeVisible();
  const debes = page.getByRole('list', { name: 'Lo que le debés' });
  await expect(debes.getByRole('listitem')).toHaveCount(1);
  await expect(debes).toContainText('Faltan $100.000,00 de $150.000,00');
  await page.screenshot({ path: `e2e/capturas/pagar-deuda-${test.info().project.name}.png` });
});

test('paga solo lo tildado y no deja pagar de más', async ({ page }) => {
  await tresFacturas();
  await page.goto(`/admin/proveedores/${proveedorId}`);
  const abrir = page.getByRole('button', { name: 'Pagar deuda' });
  await esperarHidratacion(abrir);
  await abrir.click();
  const ventana = page.getByRole('dialog', { name: 'Pagar deuda' });
  await ventana.getByLabel(/Factura 2/).uncheck();
  await expect(ventana.getByLabel('Cuánto pagás')).toHaveValue('300.000');
  await ventana.getByLabel('Cuánto pagás').fill('400.000');
  await expect(ventana).toContainText('Le debés $300.000,00: no le podés pagar más.');
  await ventana.getByLabel('Cuánto pagás').fill('300.000');
  await elegirEnLaLista(ventana.getByLabel('Medio de pago'), 'Cheque');
  await ventana.getByRole('button', { name: 'Anotar el pago' }).click();
  await expect(page.getByText('Pago anotado')).toBeVisible();
  const debes = page.getByRole('list', { name: 'Lo que le debés' });
  await expect(debes.getByRole('listitem')).toHaveCount(1);
  await expect(debes).toContainText('Factura 2');
});
