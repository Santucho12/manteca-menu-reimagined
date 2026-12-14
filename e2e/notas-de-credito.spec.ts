// Santiago, 2026-12-10 (pedido 220): notas de crédito de proveedores.
import { expect, test } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import { sembrarPorPagar } from '../tests/gastos-de-prueba';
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
