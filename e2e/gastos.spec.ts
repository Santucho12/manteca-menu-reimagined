import { expect, test, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { mesAnterior, nombreDelMes } from '../src/lib/gastos/meses';
import { sumarDias } from '../src/lib/reportes/periodos';
import {
  borrarCategoriasConSusGastos,
  pagarLoDelFijo,
  sembrarCategoriaDeGasto,
  sembrarGasto,
  sembrarRecurrente,
} from '../tests/gastos-de-prueba';
import {
  SESIONES,
  aviso,
  elegirEnLaLista,
  esperarHidratacion,
  filasDeLaTabla,
  filasDeProximos,
} from './ayudas';

test.use({ storageState: SESIONES.admin });

const HOY = diaEnArgentina(new Date());
const MES = HOY.slice(0, 7);
let categorias: string[] = [];
test.afterEach(async () => {
  await borrarCategoriasConSusGastos(categorias);
  categorias = [];
});

async function categoria() {
  const sembrada = await sembrarCategoriaDeGasto();
  categorias.push(sembrada.id);
  return sembrada;
}

// Gastos pagados, Próximos pagos y Gastos fijos son tablas desde 1024 px y listas más angosto.
const filas = (page: Page, tabla: string) => filasDeLaTabla(page, tabla);

test('el mes va con flechas y no pasa al que no llegó', async ({ page }) => {
  await page.goto('/admin/gastos');
  // En Pagados: Próximos pagos también nombra el mes en curso cuando hay algo que vence en él.
  const pagados = page.getByRole('region', { name: 'Pagados' });
  // El mes se nombra en el título del bloque y en su selector: basta con uno.
  await expect(
    pagados.getByText(nombreDelMes(MES), { exact: true }).locator('visible=true').first(),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mes siguiente' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Mes anterior' }).click();
  await expect(page).toHaveURL(new RegExp(`mes=${mesAnterior(MES)}`));
  await expect(
    pagados
      .getByText(nombreDelMes(mesAnterior(MES)), { exact: true })
      .locator('visible=true')
      .first(),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Mes siguiente' }).click();
  await expect(page).toHaveURL(/\/admin\/gastos$/);
});

// La pastilla Fijos ya no está: Pagados se filtra por categoría y dice cuántos son y cuánto suman.
test('Pagados marca el pago de un fijo y suma lo filtrado', async ({ page }) => {
  const { id, nombre } = await categoria();
  const fijo = await sembrarRecurrente({ categoria: nombre, primerVencimiento: HOY });
  await sembrarGasto({ categoriaId: id, fecha: HOY, montoCentavos: 123450 });
  // Al abrir, lo de hoy queda por pagar; pagado, pasa a Pagados.
  await page.goto('/admin/gastos');
  await pagarLoDelFijo(fijo.id, HOY);
  await page.goto(`/admin/gastos?categoria=${id}`);
  const pagados = await filas(page, 'Gastos pagados');
  await expect(pagados).toHaveCount(2);
  await expect(pagados.filter({ hasText: 'Todos los meses' })).toHaveCount(1);
  await expect(page.getByText('2 Resultados · $501.234,50')).toBeVisible();
});

test('la categoría se aplica sola, sin botón ni filtro de proveedor', async ({ page }) => {
  const { id, nombre } = await categoria();
  await sembrarGasto({ categoriaId: id, fecha: HOY });
  await page.goto('/admin/gastos');
  await expect(page.getByRole('button', { name: 'Filtrar' })).toHaveCount(0);
  const pagados = page.getByRole('region', { name: 'Pagados' });
  await expect(pagados.getByLabel('Proveedor')).toHaveCount(0);
  await pagados.getByRole('combobox', { name: 'Categoría' }).click();
  await page.getByRole('option', { name: nombre, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`categoria=${id}`));
  await expect(await filas(page, 'Gastos pagados')).toHaveCount(1);
});

test('Próximos pagos: cada fijo activo, por fecha, y los pausados aparte', async ({ page }) => {
  const [pronto, despues, pausado] = [await categoria(), await categoria(), await categoria()];
  await sembrarRecurrente({ categoria: despues.nombre, primerVencimiento: sumarDias(HOY, 10) });
  await sembrarRecurrente({ categoria: pronto.nombre, primerVencimiento: sumarDias(HOY, 3) });
  const lejos = sumarDias(HOY, 5);
  await sembrarRecurrente({ categoria: pausado.nombre, primerVencimiento: lejos, activo: false });
  await page.goto('/admin/gastos');
  const proximos = await filasDeProximos(page);
  const textos = await proximos.allTextContents();
  const lugar = (nombre: string) => textos.findIndex((texto) => texto.includes(nombre));
  expect(lugar(pronto.nombre)).toBeGreaterThanOrEqual(0);
  expect(lugar(pronto.nombre)).toBeLessThan(lugar(despues.nombre));
  expect(lugar(pausado.nombre)).toBe(-1);
  const fila = proximos.filter({ hasText: pronto.nombre });
  await expect(fila).toContainText('En 3 días');
  await expect(
    page.getByText(/Falta pagar este mes|Este mes no queda nada por pagar/),
  ).toBeVisible();
  // Los pausados están en Gastos fijos, al final (pedido 171).
  await page.getByRole('tab', { name: /Gastos fijos/ }).click();
  await expect(
    (await filas(page, 'Gastos fijos')).filter({ hasText: pausado.nombre }),
  ).toContainText('Pausado');
});

test('un monto mal escrito y una categoría sin su proveedor se explican', async ({ page }) => {
  const conProveedor = await sembrarCategoriaDeGasto({ pideProveedor: true });
  categorias.push(conProveedor.id);
  await page.goto('/admin/gastos/nuevo');
  await esperarHidratacion(page.getByLabel('Categoría'));
  await page.getByLabel('Categoría').selectOption({ label: conProveedor.nombre });
  // El campo solo deja escribir dígitos y una coma con dos decimales (Santiago, 2026-11-21): lo
  // que todavía no sirve como monto es el cero.
  await page.getByLabel('Monto').fill('0');
  await elegirEnLaLista(page.getByLabel('Medio de pago'), 'Otro');
  await page.getByRole('button', { name: 'Cargar gasto' }).click();
  await expect(page.getByLabel('Monto')).toHaveAccessibleDescription(
    'Escribí el monto en pesos, con coma para los centavos: 12.345,50.',
  );
  await page.getByLabel('Monto').fill('100');
  await page.getByRole('button', { name: 'Cargar gasto' }).click();
  await expect(aviso(page)).toHaveText('Esta categoría pide un proveedor. Elegilo de la lista.');
});

test('edita y anula con motivo: queda marcado y no cuenta en el total', async ({ page }) => {
  const { id: categoriaId } = await categoria();
  const gasto = await sembrarGasto({ categoriaId, fecha: HOY, montoCentavos: 50000 });
  await page.goto(`/admin/gastos/${gasto.id}`);
  await page.getByLabel('Monto').fill('600');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gastos' })).toBeVisible();
  await page.goto(`/admin/gastos?categoria=${categoriaId}`);
  await expect(page.getByText('1 Resultado · $600,00')).toBeVisible();
  await page.goto(`/admin/gastos/${gasto.id}`);
  await page.getByRole('button', { name: 'Anular' }).click();
  await page.getByLabel('Motivo').fill('Cargado dos veces');
  await page.getByRole('button', { name: 'Confirmar anulación' }).click();
  await expect(page.getByText('Anulado: Cargado dos veces')).toBeVisible();
  await page.goto(`/admin/gastos?categoria=${categoriaId}`);
  // El anulado sigue en la lista, marcado, pero no suma.
  await expect(page.getByText(/Resultados? · \$0,00$/)).toBeVisible();
  await expect(await filas(page, 'Gastos pagados')).toContainText('Anulado');
});

test('guarda capturas de la pantalla y del formulario', async ({ page }, info) => {
  const { id: categoriaId } = await categoria();
  await sembrarGasto({ categoriaId, fecha: HOY });
  await page.goto('/admin/gastos');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `e2e/capturas/gastos-${info.project.name}.png`, fullPage: true });
  await page.goto('/admin/gastos/nuevo');
  await page.screenshot({
    path: `e2e/capturas/gasto-nuevo-${info.project.name}.png`,
    fullPage: true,
  });
});

for (const rol of ['caja', 'invitado'] as const) {
  test.describe(`con la sesion de ${rol}`, () => {
    test.use({ storageState: SESIONES[rol] });

    test('no entra a gastos', async ({ page }) => {
      await page.goto('/admin/gastos');
      await expect(page).toHaveURL(/\/admin$/);
    });
  });
}

test('una tarjeta por categoria con sus gastos y su total', async ({ page }) => {
  const { id, nombre } = await categoria();
  const otra = await categoria();
  await sembrarGasto({ categoriaId: id, fecha: HOY, montoCentavos: 100000 });
  await sembrarGasto({ categoriaId: id, fecha: HOY, montoCentavos: 50000 });
  await sembrarGasto({ categoriaId: otra.id, fecha: HOY, montoCentavos: 7000 });
  await page.goto('/admin/gastos');
  const tarjetas = page.getByRole('list', { name: 'Categorías del mes' });
  const suya = tarjetas.getByRole('listitem').filter({ hasText: nombre });
  await expect(suya).toContainText('2 gastos');
  await expect(suya).toContainText('$1.500,00');
  await expect(tarjetas.getByRole('listitem').filter({ hasText: otra.nombre })).toContainText(
    '1 gasto',
  );
  await suya.getByRole('button').click();
  const ventana = page.getByRole('dialog', { name: nombre });
  await expect(ventana.getByRole('listitem')).toHaveCount(2);
  await expect(ventana.getByRole('link')).toHaveCount(0);
});

// Santiago, 2026-12-10: el número de factura también se anota al editar el gasto.
test('al editar el gasto se anota el número de factura', async ({ page }) => {
  const { id: categoriaId } = await categoria();
  const gasto = await sembrarGasto({ categoriaId, fecha: HOY, montoCentavos: 50000 });
  await page.goto(`/admin/gastos/${gasto.id}`);
  await esperarHidratacion(page.getByLabel('Número de factura (opcional)'));
  await page.getByLabel('Número de factura (opcional)').fill('A-0001-77');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await page.goto(`/admin/gastos/${gasto.id}`);
  await expect(page.getByLabel('Número de factura (opcional)')).toHaveValue('A-0001-77');
});

// Santiago, 2026-12-10: el número de factura se anota al cargar y al editar, siempre opcional.
const FACTURA = 'Número de factura (opcional)';

test('al cargar y al editar el gasto se anota el número de factura', async ({ page }) => {
  const { id: categoriaId, nombre } = await categoria();
  await page.goto('/admin/gastos/nuevo');
  await esperarHidratacion(page.getByLabel('Categoría'));
  await page.getByLabel('Categoría').selectOption({ label: nombre });
  await page.getByLabel('Monto').fill('700');
  await elegirEnLaLista(page.getByLabel('Medio de pago'), 'Otro');
  await page.getByLabel(FACTURA).fill('A-0001-76');
  await page.getByRole('button', { name: 'Cargar gasto' }).click();
  // La tabla de la computadora lo muestra en su columna Factura; la tarjeta del celular, «Factura …».
  await expect(
    page
      .getByText(/A-0001-76/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();

  const gasto = await sembrarGasto({ categoriaId, fecha: HOY, montoCentavos: 50000 });
  await page.goto(`/admin/gastos/${gasto.id}`);
  await esperarHidratacion(page.getByLabel(FACTURA));
  await page.getByLabel(FACTURA).fill('A-0001-77');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await page.goto(`/admin/gastos/${gasto.id}`);
  await expect(page.getByLabel(FACTURA)).toHaveValue('A-0001-77');
});
