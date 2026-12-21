import { expect, test, type Locator, type Page } from '@playwright/test';
import { MENSAJES_DEL_MOSTRADOR } from '../src/lib/vender/escritura';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { sembrarGramos, sembrarUnidades } from '../tests/costos-de-prueba';
import {
  sembrarCategoria,
  sembrarProducto,
  type CategoriaSembrada,
  type ProductoSembrado,
} from '../tests/menu-de-prueba';
import { borrarVentas, idsDeVentasDeLasFormas, ventaDe } from '../tests/ventas-de-prueba';
import { cambiarElMenu } from '../tests/ventas-para-editar';
import {
  SESIONES,
  abrirVender,
  cuenta,
  formaDelProducto,
  irAlCobro,
  medioDePago,
  ventanaDeCobro,
} from './ayudas';

// Puntos 1, 3, 15 y 19 de la revisión general (Santiago, 2026-12-21, pedido 239).
test.use({ storageState: SESIONES.caja });

let facturas: CategoriaSembrada;
let peso: CategoriaSembrada;
let cafe: ProductoSembrado;

// Facturas con los precios de la carta y algo que va por peso: $3.300 el cuarto.
test.beforeEach(async () => {
  facturas = await sembrarCategoria({
    presentaciones: ['Docena', 'Media docena', 'Unidad'],
    compartidos: [2_200_000, 1_400_000, 350_000],
  });
  await sembrarUnidades(facturas, 0, 12);
  await sembrarUnidades(facturas, 1, 6);
  await sembrarUnidades(facturas, 2, 1);
  await sembrarProducto(facturas, { precios: [null, null, null] });
  peso = await sembrarCategoria({ presentaciones: ['Por cuarto'], compartidos: [null] });
  await sembrarGramos(peso, 0, 250);
  cafe = await sembrarProducto(peso, { precios: [330_000], nombre: `Café ${peso.nombre}` });
});

const formas = () => [facturas, peso].flatMap((c) => c.presentaciones.map((p) => p.id));
const ventas = () => idsDeVentasDeLasFormas(formas());

test.afterEach(async () => {
  await borrarVentas(await ventas(), { categoriasDelMenu: [facturas.id, peso.id] });
});

async function abrir(page: Page, categoria: CategoriaSembrada) {
  await abrirVender(page);
  await page
    .getByRole('navigation', { name: 'Categorías' })
    .getByRole('button', { name: categoria.nombre })
    .click();
}

const confirmar = (page: Page) =>
  ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' });
const falta = (page: Page) => ventanaDeCobro(page).getByRole('status');

/** Una docena en la cuenta y la ventana de cobro abierta, en efectivo. */
async function cobrarUnaDocena(page: Page) {
  await abrir(page, facturas);
  await formaDelProducto(page, facturas.nombre, 'Docena').click();
  await irAlCobro(page);
  await expect(falta(page)).toHaveText('Elegí cómo paga.');
  await medioDePago(page, 'Efectivo').click();
}

async function laVenta() {
  await expect.poll(async () => (await ventas()).length).toBe(1);
  return ventaDe((await ventas())[0]!);
}

/** Si nada tapa el centro del elemento y entra en la pantalla. */
const seVe = (elemento: Locator) =>
  elemento.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const encima = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.bottom <= innerHeight && !!encima && e.contains(encima);
  });

test('un descuento a medio escribir no deja cobrar y dice qué falta', async ({ page }, info) => {
  await cobrarUnaDocena(page);
  const ventana = ventanaDeCobro(page);
  await ventana.getByRole('switch', { name: 'Hacer un descuento' }).click();
  await expect(falta(page)).toHaveText('Escribí el porcentaje del descuento.');
  await expect(confirmar(page)).toBeDisabled();
  await ventana.getByLabel('Porcentaje de descuento').fill('100');
  await expect(falta(page)).toHaveText('Con ese descuento no queda nada para cobrar.');
  await ventana.getByRole('button', { name: 'Total final' }).click();
  await ventana.getByRole('textbox', { name: 'Total final' }).fill('25000');
  await expect(falta(page)).toHaveText('El total final tiene que ser menor que $22.000,00.');
  await ventana.getByRole('button', { name: 'Porcentaje', exact: true }).click();
  await ventana.getByLabel('Porcentaje de descuento').fill('7,5');
  await expect(ventana).toContainText('Se descuentan $1.650,00');
  await expect(falta(page)).toHaveText('Escribí el motivo del descuento.');
  await expect(confirmar(page)).toBeDisabled();
  await page.screenshot({ path: `e2e/capturas/cobro-que-falta-${info.project.name}.png` });
  await ventana.getByLabel('Motivo del descuento').fill('Cliente de siempre');
  await confirmar(page).click();
  await expect(page.getByText('Venta guardada: $20.350,00')).toBeVisible();
  expect(await laVenta()).toMatchObject({
    total_centavos: 2_035_000,
    descuento_centavos: 165_000,
    descuento_porcentaje: 7.5,
  });
});

test('una docena surtida con el precio a mano se cobra a ese precio, con centavos', async ({
  page,
}) => {
  await abrir(page, facturas);
  await formaDelProducto(page, facturas.nombre, 'Docena').click();
  await cuenta(page).getByRole('button', { name: 'Cambiar precio' }).click();
  await cuenta(page).getByRole('textbox').fill('25000,50');
  await cuenta(page).getByRole('button', { name: 'Usar' }).click();
  await expect(cuenta(page)).toContainText('A mano $25.000,50');
  await irAlCobro(page);
  await medioDePago(page, 'QR').click();
  await expect(falta(page)).toHaveText('Escribí por qué cambiaste el precio.');
  await ventanaDeCobro(page).getByLabel('Motivo del precio cambiado').fill('Precio de Pedidos Ya');
  await confirmar(page).click();
  await expect(page.getByText('Venta guardada: $25.000,50')).toBeVisible();
  expect((await laVenta()).total_centavos).toBe(2_500_050);
});

test('el rechazo se lee entero, también en una pantalla baja', async ({ page }, info) => {
  if (info.project.name === 'computadora') await page.setViewportSize({ width: 1280, height: 720 });
  await cobrarUnaDocena(page);
  await cambiarElMenu(facturas.presentaciones[0]!.id, 2_300_000);
  await confirmar(page).click();
  const alerta = ventanaDeCobro(page).getByRole('alert');
  await expect(alerta).toHaveText(MENSAJES_DEL_MOSTRADOR.precio);
  await expect(ventanaDeCobro(page)).toContainText('$23.000,00');
  await expect.poll(() => seVe(alerta)).toBe(true);
  await page.screenshot({ path: `e2e/capturas/cobro-rechazado-${info.project.name}.png` });
});

test('si un producto dejó de venderse, dice cuál salió de la cuenta', async ({ page }) => {
  await abrir(page, facturas);
  await formaDelProducto(page, facturas.nombre, 'Docena').click();
  await page.getByLabel('Buscar un producto').fill(`cafe ${peso.nombre}`);
  await formaDelProducto(page, cafe.nombre, 'Por cuarto').click();
  await page.getByRole('button', { name: 'Sumar a la cuenta' }).click();
  await irAlCobro(page);
  await medioDePago(page, 'Efectivo').click();
  await clienteSecretoDePruebas().from('productos').update({ activo: false }).eq('id', cafe.id);
  await confirmar(page).click();
  await expect(ventanaDeCobro(page)).toContainText(
    `Ya no se vende y salió de la cuenta: ${cafe.nombre} · Por cuarto.`,
  );
  await expect(ventanaDeCobro(page)).toContainText('$22.000,00');
});

test('el peso se borra y se escribe de nuevo, y sin peso no se suma', async ({ page }, info) => {
  await abrir(page, peso);
  await formaDelProducto(page, cafe.nombre, 'Por cuarto').click();
  const balanza = page.getByRole('dialog', { name: cafe.nombre });
  const campo = balanza.getByLabel('Gramos');
  await campo.fill('');
  await expect(balanza.getByRole('button', { name: 'Escribí el peso' })).toBeDisabled();
  await campo.pressSequentially('300');
  await expect(campo).toHaveValue('300');
  await expect(balanza).toContainText('$3.960,00');
  await page.screenshot({ path: `e2e/capturas/balanza-${info.project.name}.png` });
  await balanza.getByRole('button', { name: 'Sumar a la cuenta' }).click();
  await expect(cuenta(page)).toContainText('300 g');
});

test('avisa cuando con una factura más se paga menos', async ({ page }, info) => {
  await abrir(page, facturas);
  const unidad = formaDelProducto(page, facturas.nombre, 'Unidad');
  for (let i = 0; i < 5; i += 1) await unidad.click();
  const oferta = 'Con 1 más pagás $14.000,00 en vez de $17.500,00.';
  await expect(cuenta(page)).toContainText(oferta);
  await page.screenshot({ path: `e2e/capturas/oferta-${info.project.name}.png`, fullPage: true });
  await unidad.click();
  await expect(cuenta(page)).not.toContainText(oferta);
  await expect(cuenta(page)).toContainText('$14.000,00');
});
