// Santiago, 2026-12-10 (pedido 220): notas de crédito de proveedores.
import { expect, test } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { fechaParaMostrar } from '../src/lib/gastos/pantalla';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import { sembrarGasto, sembrarPorPagar } from '../tests/gastos-de-prueba';
import { SESIONES, elegirEnLaLista, esperarHidratacion, filasDeLaTabla } from './ayudas';

test.use({ storageState: SESIONES.admin });

let siembra = new SiembraDeCompras();
test.afterEach(async () => {
  await siembra.borrar();
  siembra = new SiembraDeCompras();
});

test('una nota de crédito queda a favor y se usa al pagarle', async ({ page }) => {
  const proveedor = await siembra.proveedor();
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  const cargar = page.getByRole('button', { name: 'Cargar nota de crédito' });
  await esperarHidratacion(cargar);
  await cargar.click();
  const ventana = page.getByRole('dialog', { name: 'Nota de crédito' });
  await ventana.getByLabel('Monto').fill('3.000');
  // Un número propio: la base de pruebas ya tiene notas sembradas como NC-0001.
  const numero = `NC-${crypto.randomUUID().slice(0, 8)}`;
  await ventana.getByLabel('Número (opcional)').fill(numero);
  await ventana.getByRole('button', { name: 'Cargar la nota' }).click();
  // El saldo se destaca en su recuadro, con el monto debajo (PR #35 y #37 del 10/12).
  const saldo = page.getByText('Saldo a favor', { exact: true }).locator('xpath=..');
  await expect(saldo).toContainText('$3.000,00');

  const { id } = await sembrarPorPagar({
    proveedorId: proveedor.id,
    categoria: 'Mercadería',
    descripcion: 'Harina con nota',
    vencimiento: diaEnArgentina(new Date()),
  });
  siembra.porPagar.push(id);
  await page.goto('/admin/gastos');
  await (
    await filasDeLaTabla(page, 'Próximos pagos')
  )
    .filter({ hasText: 'Harina con nota' })
    .getByRole('button', { name: 'Marcar como pago' })
    .click();
  const pago = page.getByRole('dialog', { name: 'Marcar como pago' });
  await pago.getByLabel('Saldo a favor que usás').fill('1.000');
  await elegirEnLaLista(pago.getByLabel('Medio de pago'), 'Transferencia');
  await pago.getByRole('button', { name: 'Anotar el pago' }).click();
  await expect(page.getByText('Pago anotado')).toBeVisible();
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select('credito_usado_centavos')
    .eq('por_pagar_id', id);
  expect(data).toEqual([{ credito_usado_centavos: 100_000 }]);
  const pagados = await filasDeLaTabla(page, 'Gastos pagados');
  await expect(pagados.filter({ hasText: numero })).toContainText('Nota de crédito');

  // Pedido 223: lo pagado con saldo lo dice debajo, y las notas no se cuentan como gastos.
  // Pedido 224: una píldora debajo del monto; lo pagado de verdad, en su descripción.
  const pildora = pagados
    .filter({ hasText: 'Harina con nota' })
    .getByText('−$1.000,00 de saldo a favor', { exact: true });
  await expect(pildora).toBeVisible();
  await expect(pildora).toHaveAttribute(
    'title',
    'Usaste $1.000,00 de saldo a favor · pagaste $7.000,00',
  );
  const mercaderia = page
    .getByRole('list', { name: 'Categorías del mes' })
    .getByRole('listitem')
    .filter({ has: page.getByText('Mercadería', { exact: true }) });
  await expect(mercaderia.getByText(/^\d+ notas?$/)).toBeVisible();
  await expect(page.getByText(/^\d+ gastos? · \d+ notas? de crédito$/)).toBeVisible();

  // Pedido 225: la ficha del gasto dice en su resumen el saldo usado y lo pagado de verdad.
  await pagados.filter({ hasText: 'Harina con nota' }).getByRole('link').first().click();
  const resumen = page.getByLabel('Lo que se pagó', { exact: true });
  await expect(resumen).toContainText('Saldo a favor usado');
  await expect(resumen).toContainText('−$1.000,00');
  await expect(resumen).toContainText('Pagaste');
  await expect(resumen).toContainText('$7.000,00');
});

// Santiago, 2026-12-20 (pedido 238): la ficha de una nota era el formulario de un gasto y, al
// guardar, la nota pasaba a positivo. Ahora se lee y, si está mal, se anula.
test('la ficha de una nota se lee y se anula, no se edita', async ({ page }) => {
  const hoy = diaEnArgentina(new Date());
  const proveedor = await siembra.proveedor();
  const { id } = await sembrarGasto({
    categoria: 'Mercadería',
    proveedorId: proveedor.id,
    montoCentavos: -420_000,
    fecha: hoy,
    descripcion: 'Nota de crédito',
    esNotaDeCredito: true,
  });
  siembra.gastos.push(id);
  await page.goto(`/admin/gastos/${id}`);
  const titulo = page.getByRole('heading', { level: 1 });
  await expect(titulo).toHaveText(`Nota de crédito del ${fechaParaMostrar(hoy)}`);
  const ficha = page.getByRole('main');
  await expect(ficha.getByText('$4.200,00 a favor', { exact: true })).toBeVisible();
  await expect(ficha.getByText(proveedor.nombre, { exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Monto' })).toHaveCount(0);
  const anular = page.getByRole('button', { name: 'Anular' });
  await esperarHidratacion(anular);
  await anular.click();
  const ventana = page.getByRole('dialog', { name: 'Anular la nota de crédito' });
  await ventana.getByLabel('Motivo').fill('Era de otro proveedor');
  await ventana.getByRole('button', { name: 'Confirmar anulación' }).click();
  await expect(page.getByText('Nota de crédito anulada')).toBeVisible();
  await expect(ficha.getByText('Era de otro proveedor', { exact: false })).toBeVisible();
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select('anulado, monto_centavos')
    .eq('id', id)
    .single();
  expect(data).toEqual({ anulado: true, monto_centavos: -420_000 });
});
