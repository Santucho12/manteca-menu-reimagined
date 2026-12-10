// Santiago, 2026-12-10 (pedido 219): el número de factura al marcar como pago, y en Pagados.
import { expect, test } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { clienteSecretoDePruebas } from '../tests/clientes';
import {
  borrarCategoriasConSusGastos,
  sembrarCategoriaDeGasto,
  sembrarPorPagar,
} from '../tests/gastos-de-prueba';
import { SESIONES, elegirEnLaLista, filasDeLaTabla } from './ayudas';

test.use({ storageState: SESIONES.admin });

let categoria = '';
test.afterEach(async () => {
  await borrarCategoriasConSusGastos([categoria]);
});

test('al marcar como pago se anota la factura, y Pagados la muestra', async ({ page }) => {
  categoria = (await sembrarCategoriaDeGasto()).id;
  const { id } = await sembrarPorPagar({
    categoriaId: categoria,
    descripcion: 'Luz con factura',
    vencimiento: diaEnArgentina(new Date()),
  });
  await page.goto('/admin/gastos');
  const porPagar = await filasDeLaTabla(page, 'Próximos pagos');
  await porPagar
    .filter({ hasText: 'Luz con factura' })
    .getByRole('button', { name: 'Marcar como pago' })
    .click();
  const ventana = page.getByRole('dialog', { name: 'Marcar como pago' });
  await ventana.getByLabel('Número de factura (opcional)').fill('A-0001-00004567');
  await elegirEnLaLista(ventana.getByLabel('Medio de pago'), 'Transferencia');
  await ventana.getByRole('button', { name: 'Anotar el pago' }).click();
  await expect(page.getByText('Pago anotado')).toBeVisible();
  const pagados = await filasDeLaTabla(page, 'Gastos pagados');
  await expect(pagados.filter({ hasText: 'Luz con factura' })).toContainText('A-0001-00004567');
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select('comprobante')
    .eq('por_pagar_id', id);
  expect(data).toEqual([{ comprobante: 'A-0001-00004567' }]);
});
