import { expect, test, type Page } from '@playwright/test';
import {
  borrarProveedores,
  idsDeProveedoresLlamados,
  nombreDeProveedor,
  sembrarProveedor,
} from '../tests/proveedores-de-prueba';
import { diaEnArgentina } from '../src/lib/fechas';
import {
  borrarGastos,
  sembrarGasto,
  sembrarPorPagar,
  sembrarRecurrente,
} from '../tests/gastos-de-prueba';
import {
  borrarInsumos,
  sembrarFormaDeCompra,
  sembrarInsumo,
} from '../tests/materia-prima-de-prueba';
import { nombreDelMes } from '../src/lib/gastos/meses';
import { SESIONES, filasDeLaTabla } from './ayudas';

test.use({ storageState: SESIONES.admin });

let nombres: string[] = [];
let gastos: string[] = [];
let recurrentes: string[] = [];
let porPagar: string[] = [];
let insumos: string[] = [];
test.afterEach(async () => {
  await borrarGastos({ gastos, recurrentes, porPagar });
  gastos = [];
  recurrentes = [];
  porPagar = [];
  await borrarProveedores(await idsDeProveedoresLlamados(nombres));
  nombres = [];
  await borrarInsumos(insumos);
  insumos = [];
});

function nuevoNombre(): string {
  const nombre = nombreDeProveedor();
  nombres.push(nombre);
  return nombre;
}

async function completar(page: Page, nombre: string, telefono = '11 2345-6789') {
  await page.goto('/admin/proveedores/nuevo');
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByLabel('Teléfono de WhatsApp').fill(telefono);
  await page.getByLabel('Observaciones').fill('Alias: molino.sur');
  await page.getByRole('button', { name: 'Cargar proveedor' }).click();
}

// La lista es una tabla desde 1024 px y tarjetas más angosto (pedido 206).
async function fila(page: Page, nombre: string) {
  return (await filasDeLaTabla(page, 'Proveedores')).filter({ hasText: nombre });
}

// Las cifras de arriba: el bloque que lleva esa etiqueta, con su monto.
function cifra(page: Page, etiqueta: string) {
  return page
    .locator('section')
    .filter({ has: page.getByText(etiqueta, { exact: true }) })
    .last();
}

test('carga un proveedor y se ve en la ficha con su WhatsApp', async ({ page }) => {
  const nombre = nuevoNombre();
  await completar(page, nombre);
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  await expect(page.getByText('+54 9 11 2345-6789')).toBeVisible();
  await expect(page.getByText('Alias: molino.sur')).toBeVisible();
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
    'href',
    'https://wa.me/5491123456789',
  );
});

// Qué le comprás se elige de Materia prima, no se escribe (Santiago, 2026-11-24).
test('al cargarlo elige de Materia prima lo que le compra', async ({ page }) => {
  const insumo = await sembrarInsumo();
  insumos.push(insumo.id);
  const sinProveedor = { proveedorId: null, precioCentavos: null };
  await sembrarFormaDeCompra({ insumoId: insumo.id, localId: insumo.local_id, ...sinProveedor });
  const nombre = nuevoNombre();
  await page.goto('/admin/proveedores/nuevo');
  await page.getByLabel('Nombre').fill(nombre);
  await page
    .getByLabel('Qué le comprás')
    .selectOption({ label: `${insumo.nombre} · Bolsa de 25 kg` });
  await page.getByLabel('Precio de referencia').fill('32.000');
  await expect(page.getByText('Le comprás 1 cosa')).toBeVisible();
  await page.getByRole('button', { name: 'Cargar proveedor' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  const suyas = page.getByRole('list', { name: 'Qué le comprás' }).getByRole('listitem');
  await expect(suyas.filter({ hasText: insumo.nombre })).toContainText('$32.000,00');
});

test('un nombre repetido avisa y deja cargarlo igual', async ({ page }) => {
  const nombre = nuevoNombre();
  await sembrarProveedor({ nombre });
  await completar(page, nombre.toLowerCase());
  nombres.push(nombre.toLowerCase());
  const aviso = page.getByRole('alertdialog');
  await expect(aviso).toContainText(`Ya hay un proveedor llamado ${nombre}.`);
  await expect(aviso).toContainText('¿Lo cargás igual?');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre.toLowerCase() })).toBeVisible();
});

test('Volver cierra el aviso y Confirmar guarda lo que esta en pantalla', async ({ page }) => {
  const nombre = nuevoNombre();
  await sembrarProveedor({ nombre });
  await completar(page, nombre);
  const aviso = page.getByRole('alertdialog');
  await expect(aviso).toBeVisible();
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(aviso).toHaveCount(0);
  await page.getByRole('button', { name: 'Cargar proveedor' }).click();
  await expect(aviso).toBeVisible();
  const otro = nuevoNombre();
  await page.getByLabel('Nombre').fill(otro);
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: otro })).toBeVisible();
});

test('explica un telefono que no sirve', async ({ page }) => {
  await completar(page, nuevoNombre(), '15 2345 6789');
  await expect(page.getByLabel('Teléfono de WhatsApp')).toHaveAccessibleDescription(
    'Escribí el número con la característica y sin el 15, por ejemplo 11 2345 6789.',
  );
});

test('busca por nombre, y sin telefono no hay boton de WhatsApp', async ({ page }) => {
  const nombre = nuevoNombre();
  await sembrarProveedor({ nombre });
  await page.goto('/admin/proveedores');
  // Busca mientras se escribe: no hay botón Buscar.
  await page.getByLabel('Buscar por nombre').fill(nombre);
  await expect(page).toHaveURL(/q=/);
  const suya = await fila(page, nombre);
  await expect(suya).toHaveCount(1);
  await expect(suya.getByRole('link', { name: /WhatsApp/ })).toHaveCount(0);
});

test('edita, desactiva y reactiva', async ({ page }) => {
  const nombre = nuevoNombre();
  const proveedor = await sembrarProveedor({ nombre });
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Ubicación').fill('Parque industrial');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Parque industrial')).toBeVisible();
  await page.getByRole('button', { name: 'Desactivar' }).click();
  await expect(
    page.getByText('Desactivado: no aparece para elegir en un gasto nuevo.'),
  ).toBeVisible();
  await page.goto(`/admin/proveedores?q=${encodeURIComponent(nombre)}`);
  await expect(await fila(page, nombre)).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver desactivados' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Proveedores desactivados' }),
  ).toBeVisible();
  await (await fila(page, nombre)).getByRole('link', { name: nombre, exact: true }).click();
  await page.getByRole('button', { name: 'Reactivar' }).click();
  await expect(page.getByRole('button', { name: 'Desactivar' })).toBeVisible();
});

test('muestra lo pagado en el mes en la lista y los gastos y totales en la ficha', async ({
  page,
}) => {
  const nombre = nuevoNombre();
  const proveedor = await sembrarProveedor({ nombre });
  const hoy = diaEnArgentina(new Date());
  const pago = { categoria: 'Mercadería', proveedorId: proveedor.id, fecha: hoy };
  gastos.push((await sembrarGasto({ ...pago, montoCentavos: 300000 })).id);
  gastos.push((await sembrarGasto({ ...pago, montoCentavos: 999, anulado: true })).id);
  await page.goto(`/admin/proveedores?q=${encodeURIComponent(nombre)}`);
  const suya = await fila(page, nombre);
  await expect(suya).toContainText('$3.000,00');
  await suya.getByRole('link', { name: nombre, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  await expect(cifra(page, `Pagado en ${nombreDelMes(hoy.slice(0, 7))}`)).toContainText(
    '$3.000,00',
  );
  await expect(cifra(page, `Pagado en ${hoy.slice(0, 4)}`)).toContainText('$3.000,00');
  // El anulado se ve tachado en la tabla, pero no suma.
  await expect(await filasDeLaTabla(page, 'Gastos pagados')).toHaveCount(2);
});

test('avisa si tiene gastos fijos activos', async ({ page }) => {
  const proveedor = await sembrarProveedor({ nombre: nuevoNombre() });
  const recurrente = await sembrarRecurrente({
    categoria: 'Mercadería',
    proveedorId: proveedor.id,
    primerVencimiento: '2099-01-01',
  });
  recurrentes.push(recurrente.id);
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await expect(page.getByText(/Tiene 1 gasto fijo activo/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Gastos' }).last()).toHaveAttribute(
    'href',
    '/admin/gastos',
  );
});

test('guarda capturas de la lista y la ficha', async ({ page }, info) => {
  const nombre = nuevoNombre();
  const proveedor = await sembrarProveedor({ nombre, telefono: '5491123456789' });
  await page.goto('/admin/proveedores');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `e2e/capturas/proveedores-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await page.screenshot({
    path: `e2e/capturas/proveedor-${info.project.name}.png`,
    fullPage: true,
  });
});

for (const rol of ['caja', 'invitado'] as const) {
  test.describe(`con la sesion de ${rol}`, () => {
    test.use({ storageState: SESIONES[rol] });

    test('no entra a proveedores', async ({ page }) => {
      await page.goto('/admin/proveedores');
      await expect(page).toHaveURL(/\/admin$/);
    });
  });
}

test('lo por pagar se ve en la lista, en la ficha y al desactivar', async ({ page }) => {
  const proveedor = await sembrarProveedor({ nombre: nuevoNombre() });
  porPagar.push((await sembrarPorPagar({ proveedorId: proveedor.id })).id);
  await page.goto(`/admin/proveedores?q=${encodeURIComponent(proveedor.nombre)}`);
  // La tabla de la computadora y las tarjetas del celular repiten el monto: vale el que se ve.
  await expect(page.getByText('Por pagar').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('$8.000,00').filter({ visible: true }).first()).toBeVisible();
  await page.goto(`/admin/proveedores/${proveedor.id}`);
  await expect(cifra(page, 'Por pagar')).toContainText('$8.000,00');
  await expect(page.getByText('Tiene $8.000,00 por pagar.')).toBeVisible();
});
