import { expect, test, type Page } from '@playwright/test';
import { fechaParaMostrar } from '../src/lib/gastos/pantalla';
import {
  borrarCierres,
  borrarDiasSinAbrir,
  diaLibre,
  diaSiguiente,
  idsDeCierresDe,
  restaurarTolerancia,
  sembrarCierre,
  sembrarCierreConSalidas,
  toleranciaDelLocal,
} from '../tests/cierres-de-prueba';
import { borrarVentas, sembrarVentaConPago } from '../tests/ventas-de-prueba';
import { SESIONES, esperarHidratacion, filasDeLaTabla, terminarCierre } from './ayudas';

test.use({ storageState: SESIONES.admin });

let fechas: string[] = [];
let ventas: string[] = [];
test.afterEach(async () => {
  await borrarCierres(await idsDeCierresDe(fechas));
  await borrarDiasSinAbrir(fechas);
  await borrarVentas(ventas);
  fechas = [];
  ventas = [];
});

function dia(): string {
  const fecha = diaLibre();
  fechas.push(fecha);
  return fecha;
}

const delDia = (fecha: string) => `desde=${fecha}&hasta=${fecha}`;
// Gastos se mira por mes.
const delMes = (fecha: string) => `mes=${fecha.slice(0, 7)}`;

// Los cierres son una tabla desde 1024 px y tarjetas más angosto (pedido 206).
async function filaDeCierre(page: Page, fecha: string) {
  return (await filasDeLaTabla(page, 'Cierres')).filter({ hasText: fechaParaMostrar(fecha) });
}

// Los turnos sin cierre son filas sin enlace propio: cada una lleva su «Cargar cierre».
function pendiente(page: Page, fecha: string) {
  return page
    .getByRole('list', { name: 'Turnos sin cierre' })
    .getByRole('listitem')
    .filter({ hasText: fechaParaMostrar(fecha) });
}

const resultado = (page: Page) => page.getByRole('region', { name: 'Resultado' });

test('ve el cierre de caja en el control con su resultado', async ({ page }) => {
  const fecha = dia();
  await sembrarCierreConSalidas(fecha);
  await page.goto(`/admin/caja/control?${delDia(fecha)}`);
  const cierre = await filaDeCierre(page, fecha);
  await expect(cierre).toContainText('Prueba Caja');
  await expect(cierre).toContainText('Con diferencia');
  await cierre.getByRole('link').click();
  await expect(page.getByText('$20.000,00').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Marcar como revisado' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Editar' })).toBeVisible();
});

test('anula el cierre con motivo y su gasto queda anulado', async ({ page }) => {
  const fecha = dia();
  const id = await sembrarCierreConSalidas(fecha);
  await page.goto(`/admin/caja/cierres/${id}`);
  await page.getByRole('button', { name: 'Anular' }).click();
  await page.getByLabel('Motivo').fill('Mal contado');
  await page.getByRole('button', { name: 'Confirmar anulación' }).click();
  await expect(resultado(page)).toContainText('Anulado');
  await expect(resultado(page)).toContainText('Motivo: Mal contado');
  await page.goto(`/admin/gastos?${delMes(fecha)}`);
  const hielo = (await filasDeLaTabla(page, 'Gastos pagados')).filter({ hasText: 'Hielo' });
  await expect(hielo.filter({ hasText: 'Anulado' }).first()).toBeVisible();
});

// Un día queda pendiente si vendió en la caja y no tiene cierre (pedido 98).
async function ventaDelDia(fecha: string) {
  ventas.push(await sembrarVentaConPago({ fecha, medio: 'qr', centavos: 1000 }));
}

test('marca los dias pendientes y filtra por estado', async ({ page }) => {
  const fecha = dia();
  await sembrarCierre({ fecha });
  await ventaDelDia(diaSiguiente(fecha));
  const tercero = diaSiguiente(fecha, 2);
  fechas.push(tercero);
  await sembrarCierre({ fecha: tercero });
  await page.goto(`/admin/caja/control?desde=${fecha}&hasta=${tercero}`);
  await expect(page.getByText(/turnos? pendientes?/)).toHaveCount(1);
  await expect(pendiente(page, diaSiguiente(fecha))).toBeVisible();
  await page.getByRole('combobox', { name: 'Estado' }).click();
  await page.getByRole('option', { name: 'Pendiente', exact: true }).click();
  await expect(page).toHaveURL(/estado=pendiente/);
  await expect(pendiente(page, diaSiguiente(fecha))).toBeVisible();
  await page.getByRole('combobox', { name: 'Estado' }).click();
  await page.getByRole('option', { name: 'Cierra', exact: true }).click();
  await expect(page.getByText('No hay cierres en estas fechas.')).toBeVisible();
});

test('el estado ya no ofrece Esperando ventas', async ({ page }) => {
  await page.goto('/admin/caja/control');
  await page.getByRole('combobox', { name: 'Estado' }).click();
  await expect(page.getByRole('option', { name: 'Con diferencia', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Esperando ventas' })).toHaveCount(0);
});

test('un dia pendiente, porque vendio, no ofrece marcarlo como que no abrio', async ({ page }) => {
  const fecha = dia();
  const elDia = diaSiguiente(fecha);
  const tercero = diaSiguiente(fecha, 2);
  fechas.push(elDia, tercero);
  await sembrarCierre({ fecha });
  await sembrarCierre({ fecha: tercero });
  await ventaDelDia(elDia);
  await page.goto(`/admin/caja/control?desde=${fecha}&hasta=${tercero}`);
  const pendientes = pendiente(page, elDia);
  await expect(pendientes.getByRole('link', { name: 'Cargar cierre' })).toBeVisible();
  await expect(pendientes.getByRole('button', { name: 'No abrió' })).toHaveCount(0);
});

test('un faltante en efectivo y un sobrante igual en tarjeta no se compensan', async ({ page }) => {
  const fecha = dia();
  ventas.push(await sembrarVentaConPago({ fecha, medio: 'efectivo', centavos: 1500000 }));
  const { id } = await sembrarCierre({ fecha, creditoCentavos: 500000 });
  await page.goto(`/admin/caja/control?${delDia(fecha)}`);
  const cierre = await filaDeCierre(page, fecha);
  await expect(cierre).toContainText('Efectivo: faltan $5.000,00');
  await expect(cierre).toContainText('Tarjeta de crédito: sobran $5.000,00');
  await page.goto(`/admin/caja/cierres/${id}`);
  await expect(resultado(page)).toContainText('Con diferencia');
  await expect(page.getByText('Faltan $5.000,00').locator('visible=true').first()).toBeVisible();
  await expect(page.getByText('Sobran $5.000,00').locator('visible=true').first()).toBeVisible();
});

test('el admin edita un cierre y el resultado se vuelve a calcular', async ({ page }) => {
  const fecha = dia();
  // El cierre sembrado tiene fondo $10.000 y $20.000 contados: con $10.000 vendidos, cierra.
  ventas.push(await sembrarVentaConPago({ fecha, medio: 'efectivo', centavos: 1000000 }));
  const { id } = await sembrarCierre({ fecha });
  await page.goto(`/admin/caja/cierres/${id}`);
  await expect(resultado(page)).toContainText('Cierra');
  await page.getByRole('link', { name: 'Editar' }).click();
  await esperarHidratacion(page.getByLabel('Efectivo', { exact: true }));
  await page.getByLabel('Efectivo', { exact: true }).fill('24.000');
  await terminarCierre(page);
  await expect(resultado(page)).toContainText('Con diferencia');
  await expect(page.getByText('Sobran $4.000,00').locator('visible=true').first()).toBeVisible();
});

test('toda la fila del cierre abre su detalle', async ({ page }) => {
  const fecha = dia();
  const id = await sembrarCierreConSalidas(fecha);
  await page.goto(`/admin/caja/control?${delDia(fecha)}`);
  const laFila = await filaDeCierre(page, fecha);
  await esperarHidratacion(laFila.getByRole('link'));
  await laFila.click({ position: { x: 300, y: 20 } });
  await expect(page).toHaveURL(new RegExp(`/admin/caja/cierres/${id}`));
});

test('cambia la tolerancia', async ({ page }) => {
  const antes = await toleranciaDelLocal();
  try {
    await page.goto('/admin/caja/control');
    await page.getByRole('button', { name: 'Ajustes de caja' }).click();
    await page.getByLabel('Tolerancia', { exact: true }).fill('750');
    await page.getByRole('button', { name: 'Guardar ajustes' }).click();
    await expect(page.getByText('Ajustes guardados.')).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Ajustes de caja' }).click();
    await expect(page.getByLabel('Tolerancia', { exact: true })).toHaveValue('750');
  } finally {
    await restaurarTolerancia(antes);
  }
});

test('guarda capturas del control y de un cierre', async ({ page }, info) => {
  const fecha = dia();
  const id = await sembrarCierreConSalidas(fecha);
  await page.goto(`/admin/caja/control?${delDia(fecha)}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `e2e/capturas/caja-control-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto(`/admin/caja/cierres/${id}`);
  await page.screenshot({
    path: `e2e/capturas/caja-cierre-${info.project.name}.png`,
    fullPage: true,
  });
});
