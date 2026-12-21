// Santiago, 2026-12-19 (pedidos 232 y 233): la compra se edita desde su gasto y se vuelve a él, y su
// nota de crédito no paga esa misma compra: queda a favor para las otras de ese proveedor. Su ficha
// dice cuánto se pagó y cuánto de eso fue con saldo a favor (pedido 235).
import { expect, test, type Page } from '@playwright/test';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import { sembrarGasto, sembrarPorPagar } from '../tests/gastos-de-prueba';
import {
  SESIONES,
  elegirEnLaLista,
  esperarHidratacion,
  esperarQueEntreTodo,
  filasDeLaTabla,
} from './ayudas';

test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCompras();
test.afterEach(async () => {
  await siembra.borrar();
  siembra = new SiembraDeCompras();
});

const captura = (nombre: string) => ({
  path: `e2e/capturas/${nombre}-${test.info().project.name}.png`,
});

/** Desde la ficha del gasto, corrige cuántas bolsas vinieron: la diferencia, en nota de crédito. */
async function editarDesdeElGasto(page: Page, ficha: string, bolsas: string, vuelve = ficha) {
  await page.goto(ficha);
  await page.getByRole('link', { name: 'Editar la compra' }).click();
  const cantidad = page.getByLabel('Cantidad', { exact: true });
  await esperarHidratacion(cantidad);
  await cantidad.fill(bolsas);
  await page.getByText('Me dieron una nota de crédito', { exact: true }).click();
  await page.getByRole('button', { name: 'Guardar lo que vino' }).click();
  await expect(page).toHaveURL(vuelve);
}

/** Carga una compra por pagar de tantas bolsas de $50.000 y queda en su ficha. */
async function cargarCompra(page: Page, proveedorId: string, bolsas: string) {
  await siembra.forma(proveedorId);
  await page.goto(`/admin/compras/nueva?proveedor=${proveedorId}`);
  await esperarHidratacion(page.getByLabel('Proveedor', { exact: true }));
  await page.getByRole('button', { name: 'Agregar artículo' }).click();
  await page.getByLabel('Qué', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Cantidad', { exact: true }).fill(bolsas);
  await page.getByLabel('Precio de cada una').fill('50.000');
  await page.getByText('Lo pago el…', { exact: true }).click();
  await page.getByRole('button', { name: 'En 7 días' }).click();
  await page.getByRole('button', { name: 'Cargar compra' }).click();
  await expect(page.getByRole('link', { name: 'Editar', exact: true })).toBeVisible();
}

/** El caso de Santiago: pide por $200.000, vino por $150.000 y le dan una nota por $50.000. */
async function compraConSuNota(page: Page, proveedorId: string) {
  await cargarCompra(page, proveedorId, '4');
  const { data } = await clienteSecretoDePruebas()
    .from('gastos_por_pagar')
    .select('id')
    .eq('proveedor_id', proveedorId)
    .single();
  // Sin pagar, al guardar vuelve a la ventana de pago (pedido 244); la prueba sigue en la ficha.
  const ficha = `/admin/gastos/por-pagar/${data!.id}`;
  await editarDesdeElGasto(page, ficha, '3', `/admin/gastos?pagar=${data!.id}`);
  await page.goto(ficha);
  return data!.id;
}

// Un número de arriba de la lista (Comprado, Pagado, Por pagar): el bloque con esa etiqueta.
const cifra = (page: Page, etiqueta: string) =>
  page
    .locator('section')
    .filter({ has: page.getByText(etiqueta, { exact: true }) })
    .last();

const pagosDe = async (proveedorId: string) => {
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select('id, monto_centavos, credito_usado_centavos')
    .eq('proveedor_id', proveedorId)
    .eq('es_nota_de_credito', false)
    .order('monto_centavos');
  return data!;
};

test('la nota de una compra no se ofrece al pagarla, y la compra se edita desde su gasto', async ({
  page,
}) => {
  const proveedor = await siembra.proveedor();
  const porPagarId = await compraConSuNota(page, proveedor.id);
  await expect(
    page.getByText('Vino por $150.000,00 y se debe la factura, $200.000,00'),
  ).toBeVisible();
  await expect(
    page.getByText('Sale de la compra: para corregirlo, editá la compra.'),
  ).toBeVisible();
  await esperarQueEntreTodo(page);
  await page.screenshot(captura('por-pagar-de-una-compra'));

  await page.goto(`/admin/gastos?pagar=${porPagarId}`);
  const pago = page.getByRole('dialog', { name: 'Marcar como pago' });
  await expect(pago).toContainText(
    'Tenés $50.000,00 a favor por la nota de crédito de esta compra. No se usa acá',
  );
  await expect(pago.getByLabel('Saldo a favor que usás')).toHaveCount(0);
  await esperarHidratacion(pago.getByLabel('Medio de pago'));
  await elegirEnLaLista(pago.getByLabel('Medio de pago'), 'Transferencia');
  await page.screenshot(captura('pagar-con-su-nota'));
  await pago.getByRole('button', { name: 'Anotar el pago' }).click();
  await expect(page.getByText('Pago anotado')).toBeVisible();
  const [pagado] = await pagosDe(proveedor.id);
  expect(pagado).toMatchObject({ monto_centavos: 20_000_000, credito_usado_centavos: 0 });

  // Ya pagada se vuelve a editar: la nota se calcula de nuevo, no se suma a la anterior.
  await editarDesdeElGasto(page, `/admin/gastos/${pagado!.id}`, '2');
  await expect(page.getByRole('list', { name: 'Lo que vino' })).toContainText('$100.000,00');
  await esperarQueEntreTodo(page);
  await page.screenshot(captura('gasto-de-una-compra'));
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  const saldo = page.getByText('Saldo a favor', { exact: true }).locator('xpath=..');
  await expect(saldo).toContainText('$100.000,00');
});

test('en Pagar deuda, la nota va a la otra compra y no a la suya', async ({ page }) => {
  const proveedor = await siembra.proveedor();
  await compraConSuNota(page, proveedor.id);
  const { id } = await sembrarPorPagar({
    proveedorId: proveedor.id,
    categoria: 'Mercadería',
    montoCentavos: 8_000_000,
    vencimiento: '2099-01-01',
    descripcion: 'Otra compra',
  });
  siembra.porPagar.push(id);
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  const abrir = page.getByRole('button', { name: 'Pagar deuda' });
  await esperarHidratacion(abrir);
  await abrir.click();
  const ventana = page.getByRole('dialog', { name: 'Pagar deuda' });
  const usar = ventana.getByLabel('Saldo a favor que usás');
  await expect(usar).toBeVisible();
  await ventana.getByLabel(/Otra compra/).uncheck();
  await expect(ventana).toContainText(
    'La nota de crédito de una compra no se usa para pagar esa misma compra',
  );
  await expect(usar).toHaveCount(0);
  await expect(ventana).toContainText('Pagás 1. Le quedan $80.000,00.');
  await page.screenshot(captura('pagar-deuda-con-su-nota'));

  await ventana.getByLabel(/Otra compra/).check();
  await usar.fill('50.000');
  await expect(ventana).toContainText('Usás $50.000,00 del saldo a favor y ponés $230.000,00.');
  await elegirEnLaLista(ventana.getByLabel('Medio de pago'), 'Transferencia');
  await ventana.getByRole('button', { name: 'Anotar el pago' }).click();
  await expect(page.getByText('Pago anotado')).toBeVisible();
  expect(await pagosDe(proveedor.id)).toMatchObject([
    { monto_centavos: 8_000_000, credito_usado_centavos: 5_000_000 },
    { monto_centavos: 20_000_000, credito_usado_centavos: 0 },
  ]);
});

test('la compra dice cuánto se pagó, cuánto fue con saldo a favor y lo que falta', async ({
  page,
}) => {
  const { id: proveedorId } = await siembra.proveedor();
  await sembrarGasto({
    proveedorId,
    categoria: 'Mercadería',
    montoCentavos: -5_000_000,
    esNotaDeCredito: true,
    fecha: '2026-12-01',
  });
  await cargarCompra(page, proveedorId, '3');
  const ficha = page.url();
  const elPago = page.getByRole('region', { name: 'El pago' });
  await expect(elPago).not.toContainText('Pagaste');

  await page.goto(`/admin/proveedores/${proveedorId}`);
  const abrir = page.getByRole('button', { name: 'Pagar deuda' });
  await esperarHidratacion(abrir);
  await abrir.click();
  const ventana = page.getByRole('dialog', { name: 'Pagar deuda' });
  await ventana.getByLabel('Cuánto pagás').fill('100.000');
  await ventana.getByLabel('Saldo a favor que usás').fill('50.000');
  await elegirEnLaLista(ventana.getByLabel('Medio de pago'), 'Transferencia');
  await ventana.getByRole('button', { name: 'Anotar el pago' }).click();
  await expect(page.getByText('Pago anotado')).toBeVisible();

  await page.goto(ficha);
  await expect(elPago).toContainText(
    'Pagaste $100.000,00 ($50.000,00 con saldo a favor). Faltan $50.000,00.',
  );
  await expect(elPago.getByText('Pagada en parte', { exact: true })).toBeVisible();
  await esperarQueEntreTodo(page);
  await page.screenshot(captura('compra-pagada-en-parte'));

  // La lista también lo dice, y lo que falta suma en Por pagar (pedido 237).
  await page.goto(`/admin/compras?proveedor=${proveedorId}`);
  const filas = await filasDeLaTabla(page, 'Compras');
  await expect(filas).toHaveCount(1);
  await expect(filas.first()).toContainText('Pagada en parte');
  await expect(cifra(page, 'Pagado')).toContainText('$100.000,00');
  await expect(cifra(page, 'Por pagar')).toContainText('$50.000,00');
  await esperarQueEntreTodo(page);
  // En el celular la lista va debajo de los números: la captura baja hasta la compra.
  await filas.first().scrollIntoViewIfNeeded();
  await page.screenshot(captura('lista-de-compras-pagada-en-parte'));
});
