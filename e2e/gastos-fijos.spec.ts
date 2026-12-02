import { expect, test, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { fechaParaMostrar } from '../src/lib/gastos/pantalla';
import { sumarMeses } from '../src/lib/gastos/vencimientos';
import { sumarDias } from '../src/lib/reportes/periodos';
import {
  borrarCategoriasConSusGastos,
  pagarLoDelFijo,
  sembrarCategoriaDeGasto,
  sembrarRecurrente,
} from '../tests/gastos-de-prueba';
import { SESIONES, esperarHidratacion, filasDeLaTabla } from './ayudas';

test.use({ storageState: SESIONES.admin });

const HOY = diaEnArgentina(new Date());
let categorias: string[] = [];
test.afterEach(async () => {
  await borrarCategoriasConSusGastos(categorias);
  categorias = [];
});

async function fijo(primerVencimiento: string) {
  const categoria = await sembrarCategoriaDeGasto();
  categorias.push(categoria.id);
  const { id } = await sembrarRecurrente({ categoria: categoria.nombre, primerVencimiento });
  return { id, nombre: categoria.nombre };
}

const fila = async (page: Page, tabla: string, texto: string) =>
  (await filasDeLaTabla(page, tabla)).filter({ hasText: texto });

async function guardar(page: Page) {
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gastos' })).toBeVisible();
}

test('cambiar el monto se ve en el próximo pago', async ({ page }) => {
  const { id, nombre } = await fijo(sumarDias(HOY, 3));
  await page.goto(`/admin/gastos/fijos/${id}`);
  await page.getByLabel('Monto').fill('600.000');
  await guardar(page);
  await expect(await fila(page, 'Próximos pagos', nombre)).toContainText('$600.000,00');
});

test('cambiar el monto no toca lo ya pagado', async ({ page }) => {
  const { id } = await fijo(HOY);
  // Al abrir, lo de hoy queda por pagar; pagado, aparece en los pagos del fijo.
  await page.goto('/admin/gastos');
  await pagarLoDelFijo(id, HOY);
  await page.goto(`/admin/gastos/fijos/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Gasto fijo' })).toBeVisible();
  await expect(await filasDeLaTabla(page, 'Pagos del fijo')).toHaveCount(1);
  await page.getByLabel('Monto').fill('600.000');
  await guardar(page);
  await page.goto(`/admin/gastos/fijos/${id}`);
  await expect(page.getByLabel('Monto')).toHaveValue('600.000');
  await expect(await filasDeLaTabla(page, 'Pagos del fijo')).toContainText('$500.000,00');
});

test('el próximo pago se cambia con el calendario', async ({ page }) => {
  const { id } = await fijo(sumarMeses(HOY, 1));
  const nuevo = `${sumarMeses(HOY, 2).slice(0, 8)}15`;
  await page.goto(`/admin/gastos/fijos/${id}`);
  await expect(page.getByLabel('Próximo pago')).toHaveText(fechaParaMostrar(sumarMeses(HOY, 1)));
  await page.getByLabel('Próximo pago').click();
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await page.getByRole('button', { name: fechaParaMostrar(nuevo) }).click();
  await guardar(page);
  await page.goto(`/admin/gastos/fijos/${id}`);
  await expect(page.getByLabel('Próximo pago')).toHaveText(fechaParaMostrar(nuevo));
});

test('se pausa y se reactiva', async ({ page }) => {
  const { id } = await fijo(sumarMeses(HOY, 1));
  await page.goto(`/admin/gastos/fijos/${id}`);
  // Se pausa con un interruptor (pedido 206): Activo o Pausado.
  const activo = page.getByRole('switch', { name: 'Activo: se carga solo' });
  await esperarHidratacion(activo);
  await activo.click();
  const pausado = page.getByRole('switch', { name: 'Pausado: no se carga' });
  await expect(pausado).not.toBeChecked();
  await pausado.click();
  await expect(page.getByRole('switch', { name: 'Activo: se carga solo' })).toBeChecked();
});

test('guarda la captura del gasto fijo', async ({ page }, info) => {
  const { id } = await fijo(HOY);
  await page.goto('/admin/gastos');
  await page.goto(`/admin/gastos/fijos/${id}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `e2e/capturas/gasto-fijo-${info.project.name}.png`,
    fullPage: true,
  });
});

for (const rol of ['caja', 'invitado'] as const) {
  test.describe(`con la sesion de ${rol}`, () => {
    test.use({ storageState: SESIONES[rol] });

    test('no entra a un gasto fijo', async ({ page }) => {
      await page.goto('/admin/gastos/fijos/00000000-0000-0000-0000-000000000000');
      await expect(page).toHaveURL(/\/admin$/);
    });
  });
}
