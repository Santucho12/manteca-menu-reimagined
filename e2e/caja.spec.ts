import { expect, test, type Page } from '@playwright/test';
import { fechaParaMostrar } from '../src/lib/gastos/pantalla';
import {
  borrarCierres,
  diaLibre,
  diaSiguiente,
  idsDeCierresDe,
  sembrarCierre,
} from '../tests/cierres-de-prueba';
import { borrarVentas, sembrarVentaConPago } from '../tests/ventas-de-prueba';
import { SESIONES, esperarHidratacion, esperarQueEntre, terminarCierre } from './ayudas';

test.use({ storageState: SESIONES.caja });

// Cada prueba usa dias viejos al azar: hay un cierre por dia y hoy queda para el uso real.
let fechas: string[] = [];
let ventas: string[] = [];
test.afterEach(async () => {
  await borrarCierres(await idsDeCierresDe(fechas));
  await borrarVentas(ventas);
  fechas = [];
  ventas = [];
});

function dia(): string {
  const fecha = diaLibre();
  fechas.push(fecha);
  return fecha;
}

// La fecha es un calendario: elegir otra pide la página con ?fecha=, el turno y el fondo de ese
// día. Un día de hace años se abre directo por la dirección, sin recorrer los meses.
async function completar(page: Page, fecha: string) {
  await page.goto(`/admin/caja?fecha=${fecha}`);
  await expect(page.getByLabel('Fecha')).toHaveText(fechaParaMostrar(fecha));
  await esperarHidratacion(page.getByLabel('Fondo inicial'));
  await page.getByLabel('Fondo inicial').fill('10.000');
  await page.getByLabel('Efectivo', { exact: true }).fill('25.000,50');
  await page.getByRole('textbox', { name: 'Queda en caja' }).fill('8.000');
}

test('carga el cierre a ciegas y despues ve su resultado completo', async ({ page }) => {
  const fecha = dia();
  await completar(page, fecha);
  await expect(page.getByText('Lo cargás como Prueba Caja')).toBeVisible();
  await expect(page.getByText(/esperado/i)).toHaveCount(0);
  await page.getByLabel('Tarjeta de crédito').fill('3.000');
  await page.getByRole('button', { name: 'Agregar retiro' }).click();
  await page.locator('#retiro-0-monto').fill('5.000');
  await page.getByLabel('Quién retiró').fill('Dueño');
  // Un gasto pagado con la caja lleva su categoría (va a Gastos).
  await page.getByRole('button', { name: 'Agregar gasto' }).click();
  await page.locator('#gasto-0-monto').fill('1.200');
  await page.getByLabel('En qué se gastó').fill('Hielo');
  await page.locator('#gasto-0-categoria').selectOption({ index: 1 });
  await terminarCierre(page, { comentario: 'Todo normal' });
  await expect(page).toHaveURL(/\/admin\/caja\/cierres\//);
  await expect(page.getByText('Con diferencia', { exact: true })).toBeVisible();
  // El resultado va en tabla y en tarjetas (una de las dos oculta): vale lo que se ve.
  const aLaVista = (texto: string) => page.getByText(texto).locator('visible=true').first();
  // Medio por medio: lo contado contra lo esperado, en tabla o en tarjetas.
  const medios = page.getByRole('region', { name: 'Medio por medio' });
  const efectivo = medios
    .getByRole('row')
    .or(medios.getByRole('listitem'))
    .filter({ hasText: 'Efectivo' });
  await expect(efectivo).toContainText('$25.000,50');
  await expect(aLaVista('Dueño')).toBeVisible();
  await expect(aLaVista('Hielo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Anular' })).toHaveCount(0);
  // Caja no ve las ventas; la ayuda dice contra qué se compara (la cuenta entera está en la del admin).
  await page.getByRole('button', { name: 'Cómo funciona esta pantalla' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'Cierra si lo que contaste coincide con las ventas del turno',
  );
});

test('el fondo inicial viene con lo que quedo en la caja el dia anterior', async ({ page }) => {
  const { fecha } = await sembrarCierre({ fecha: dia(), quedaEnCajaCentavos: 777700 });
  await page.goto(`/admin/caja?fecha=${diaSiguiente(fecha)}`);
  await expect(page.getByLabel('Fondo inicial')).toHaveValue('7.777');
});

test('avisa de que dia viene el fondo si ayer no se cargo cierre', async ({ page }) => {
  const { fecha } = await sembrarCierre({ fecha: dia(), quedaEnCajaCentavos: 777700 });
  await page.goto(`/admin/caja?fecha=${diaSiguiente(fecha)}`);
  await expect(page.getByText(/Viene del cierre del/)).toHaveCount(0);
  await page.goto(`/admin/caja?fecha=${diaSiguiente(diaSiguiente(fecha))}`);
  await expect(page.getByLabel('Fondo inicial')).toHaveValue('7.777');
  await expect(page.getByText(`Viene del cierre del ${fechaParaMostrar(fecha)}`)).toBeVisible();
});

// Con el turno ya cerrado la pantalla no ofrece otro formulario: dice que está cargado y lleva a
// verlo. Que el servidor rechace un segundo cierre lo prueban los tests de base.
test('no deja cargar dos cierres del mismo turno', async ({ page }) => {
  const { id, fecha } = await sembrarCierre({ fecha: dia() });
  await page.goto(`/admin/caja?fecha=${fecha}`);
  const diaYMes = fechaParaMostrar(fecha).slice(0, 5);
  await expect(
    page.getByText(`El cierre de la Noche del ${diaYMes} ya está cargado.`),
  ).toBeVisible();
  await expect(
    page.getByText('Si hay que corregirlo, avisale al encargado o al admin.'),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver el cierre' })).toHaveAttribute(
    'href',
    `/admin/caja/cierres/${id}`,
  );
  await expect(page.getByLabel('Fondo inicial')).toHaveCount(0);
});

// Cada medio arranca en 0 (Santiago, 2026-11-23): lo que falta es un efectivo borrado.
test('explica lo que falta', async ({ page }) => {
  await completar(page, dia());
  await page.getByLabel('Efectivo', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Guardar cierre' }).click();
  await expect(page.getByLabel('Efectivo', { exact: true })).toHaveAccessibleDescription(
    'Escribí cuánto efectivo hay en la caja.',
  );
});

// Lo que queda distinto de lo contado ya no frena el guardado: avisa qué quiere decir
// (Santiago, 2026-11-23).
test('si queda en la caja mas de lo que se conto, avisa que hubo un ingreso', async ({ page }) => {
  await completar(page, dia());
  await page.getByRole('textbox', { name: 'Queda en caja' }).fill('30.000,50');
  await expect(page.getByRole('status').filter({ hasText: 'Pusiste' })).toHaveText(
    'Pusiste $5.000,00 más que el efectivo contado: quiere decir que hubo un ingreso.',
  );
});

// Desde el pedido 231 la caja ve los cierres de todo el local, con las ventas de su turno.
test('abre el cierre de otra persona con sus ventas, y no entra al control', async ({ page }) => {
  const ajeno = await sembrarCierre({ fecha: dia(), cargadoPor: 'admin' });
  await page.goto('/admin/caja/mis-cierres');
  await expect(page.getByRole('heading', { level: 1, name: 'Cierres' })).toBeVisible();
  await page.goto(`/admin/caja/cierres/${ajeno.id}`);
  await expect(page.getByText('Ventas del turno', { exact: true })).toBeVisible();
  await page.goto('/admin/caja/control');
  await expect(page).toHaveURL(/\/admin$/);
});

test('guarda la captura de la carga', async ({ page }, info) => {
  await page.goto(`/admin/caja?fecha=${dia()}`);
  await esperarHidratacion(page.getByRole('button', { name: 'Agregar retiro' }));
  await page.getByRole('button', { name: 'Agregar retiro' }).click();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `e2e/capturas/caja-${info.project.name}.png`, fullPage: true });
});

test('guarda la captura de Cierres', async ({ page }, info) => {
  await page.goto('/admin/caja/mis-cierres');
  await expect(page.getByRole('heading', { level: 1, name: 'Cierres' })).toBeVisible();
  await esperarQueEntre(page, 'Cierres del local');
  await page.evaluate(() => document.fonts.ready);
  const ruta = `e2e/capturas/cierres-caja-${info.project.name}.png`;
  await page.screenshot({ path: ruta, fullPage: true });
});

test.describe('con la sesion de invitado', () => {
  test.use({ storageState: SESIONES.invitado });

  test('no entra a caja', async ({ page }) => {
    await page.goto('/admin/caja');
    await expect(page).toHaveURL(/\/admin$/);
  });
});

// Las ventas se cargan al cobrar (pedido 89): un cierre ya no espera las de Fudo.
test('un cierre se compara con las ventas del dia desde que se guarda', async ({ page }) => {
  const { id } = await sembrarCierre({ fecha: dia() });
  await page.goto(`/admin/caja/cierres/${id}`);
  await expect(page.getByText('Con diferencia', { exact: true })).toBeVisible();
  await expect(page.getByText('Esperado', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Esperando las ventas del día')).toHaveCount(0);
});

test('un cierre que coincide con las ventas del dia cierra', async ({ page }) => {
  const fecha = dia();
  ventas.push(await sembrarVentaConPago({ fecha, medio: 'efectivo', centavos: 1500000 }));
  await completar(page, fecha);
  await page.getByLabel('Efectivo', { exact: true }).fill('25.000');
  await terminarCierre(page);
  await expect(page.getByText('Cierra', { exact: true })).toBeVisible();
});

// Caja no corrige lo que cargo: podria acomodar el numero despues de ver la diferencia.
test('caja no edita su cierre: no ve Editar y la direccion la saca', async ({ page }) => {
  const { id } = await sembrarCierre({ fecha: dia() });
  await page.goto(`/admin/caja/cierres/${id}`);
  await expect(
    page.getByText(
      '¿Algo está mal? Avisale al encargado o a un administrador: lo corrige desde el control de cierres.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Editar cierre' })).toHaveCount(0);
  await page.goto(`/admin/caja/cierres/${id}/editar`);
  await expect(page).toHaveURL(/\/admin$/);
});
