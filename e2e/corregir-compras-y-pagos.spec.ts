// Revisión general (Santiago, 2026-12-21, pedido 241): Nueva compra avisa y usa el saldo a favor, un
// precio olvidado no pasa, «Pagarla» abre aunque falte mucho y la deuda se paga con su fecha.
import { expect, test, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { sumarDias } from '../src/lib/reportes/periodos';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import { sembrarGasto, sembrarPorPagar } from '../tests/gastos-de-prueba';
import { SESIONES, elegirEnLaLista, esperarHidratacion, esperarQueEntreTodo } from './ayudas';

test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCompras();
test.afterEach(async () => {
  await siembra.borrar();
  siembra = new SiembraDeCompras();
});

const captura = (nombre: string) => ({
  path: `e2e/capturas/${nombre}-${test.info().project.name}.png`,
  fullPage: true,
});

const nota = (proveedorId: string, pesos: number) =>
  sembrarGasto({
    proveedorId,
    categoria: 'Mercadería',
    montoCentavos: -pesos * 100,
    esNotaDeCredito: true,
    fecha: '2026-12-01',
  });

const pagosDe = async (proveedorId: string) => {
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select('fecha, monto_centavos, credito_usado_centavos')
    .eq('proveedor_id', proveedorId)
    .eq('anulado', false)
    .eq('es_nota_de_credito', false);
  return data!;
};

async function nuevaCompra(page: Page, proveedorId: string, bolsas: string) {
  await page.goto(`/admin/compras/nueva?proveedor=${proveedorId}`);
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await page.getByRole('button', { name: 'Agregar artículo' }).click();
  await page.getByLabel('Qué', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Cantidad', { exact: true }).fill(bolsas);
}

test('Nueva compra avisa el saldo a favor, lo usa y no deja pasar un precio vacío', async ({
  page,
}) => {
  const proveedor = await siembra.proveedor();
  await siembra.forma(proveedor.id);
  await nota(proveedor.id, 36_000);
  await nuevaCompra(page, proveedor.id, '2');
  await expect(page.getByText('Tenés $36.000,00 a favor con este proveedor')).toBeVisible();
  const precio = page.getByLabel('Precio de cada una');
  await expect(precio).toHaveValue('32.000');
  await precio.fill('');
  await page.getByText('Ya lo pagué', { exact: true }).click();
  await page.getByText('Transferencia', { exact: true }).click();
  await page.getByRole('button', { name: 'Usar todo' }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await expect(page.getByText('Escribí el precio. Si te lo bonificaron, poné 0.')).toBeVisible();
  await precio.fill('0');
  await expect(page.getByText('Bonificado: no suma.')).toBeVisible();
  await precio.fill('10.000');
  await page.getByRole('button', { name: 'Usar todo' }).click();
  await expect(page.getByLabel(/Saldo a favor que usaste/)).toHaveValue('20.000');
  await esperarQueEntreTodo(page);
  await page.screenshot(captura('compra-con-saldo'));
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await expect(page.getByText('Pagaste $20.000,00 ($20.000,00 con saldo a favor)')).toBeVisible();
  expect(await pagosDe(proveedor.id)).toMatchObject([
    { monto_centavos: 2_000_000, credito_usado_centavos: 2_000_000 },
  ]);
});

test('«Lo cargué mal» corrige lo pagado, sin nota de crédito', async ({ page }) => {
  const proveedor = await siembra.proveedor();
  await siembra.forma(proveedor.id);
  await nuevaCompra(page, proveedor.id, '3');
  await page.getByText('Ya lo pagué', { exact: true }).click();
  await page.getByText('Transferencia', { exact: true }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await page.getByRole('link', { name: 'Editar', exact: true }).click();
  const cantidad = page.getByLabel('Cantidad', { exact: true });
  await esperarHidratacion(cantidad);
  await cantidad.fill('2');
  await page.getByText('Lo cargué mal: pagué solo lo que vino', { exact: true }).click();
  await page.screenshot(captura('lo-cargue-mal'));
  await page.getByRole('button', { name: 'Guardar lo que vino' }).click();
  await expect(page.getByText('Pagaste $64.000,00.')).toBeVisible();
  expect(await pagosDe(proveedor.id)).toMatchObject([{ monto_centavos: 6_400_000 }]);
  await page.getByRole('link', { name: 'Ver el pago en Gastos' }).click();
  await expect(page.getByLabel('Proveedor', { exact: true })).toHaveAttribute('readonly');
  await page.screenshot(captura('gasto-de-compra'));
});

test('lo que vence lejos se abre desde el proveedor y se paga con otra fecha', async ({ page }) => {
  const proveedor = await siembra.proveedor();
  const { id } = await sembrarPorPagar({
    proveedorId: proveedor.id,
    categoria: 'Mercadería',
    montoCentavos: 15_000_000,
    vencimiento: '2099-01-01',
    descripcion: 'Factura lejana',
  });
  await page.goto(`/admin/gastos?pagar=${id}`);
  const pago = page.getByRole('dialog', { name: 'Marcar como pago' });
  await expect(pago).toContainText('Factura lejana');
  await expect(page.getByRole('tab', { name: /Otros gastos/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await expect(page.getByRole('link', { name: /Factura lejana/ })).toBeVisible();
  const abrir = page.getByRole('button', { name: 'Pagar deuda' });
  await esperarHidratacion(abrir);
  await abrir.click();
  const ventana = page.getByRole('dialog', { name: 'Pagar deuda' });
  await ventana.getByRole('button', { name: 'Ayer' }).click();
  await elegirEnLaLista(ventana.getByLabel('Medio de pago'), 'Transferencia');
  await page.screenshot(captura('deuda-con-fecha'));
  await ventana.getByRole('button', { name: 'Anotar el pago' }).click();
  await expect(page.getByText('Pago anotado')).toBeVisible();
  expect(await pagosDe(proveedor.id)).toMatchObject([
    { fecha: sumarDias(diaEnArgentina(new Date()), -1), monto_centavos: 15_000_000 },
  ]);
});
