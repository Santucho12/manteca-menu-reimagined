import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  borrarMenuDePrueba,
  idDeCategoriaPorNombre,
  sembrarCategoria,
  sembrarProducto,
} from '../tests/menu-de-prueba';
import { SESIONES, aviso, elegirOpcion, esperarNoEncontrado, esperarHidratacion } from './ayudas';

test.use({ storageState: SESIONES.admin });

let categorias: string[] = [];
test.afterEach(async () => {
  await borrarMenuDePrueba(categorias);
  categorias = [];
});

const nombreNuevo = () => `Prueba ${randomUUID().slice(0, 8)}`;

// Cada forma de venta lleva sus campos con la misma etiqueta («Se vende por», «Precio para
// todos»): se los toma por su número de forma, desde 0.
const seVendePor = (page: Page, i: number) => page.locator(`#presentacion-${i}`);
const precioParaTodos = (page: Page, i: number) => page.locator(`#compartido-${i}`);

/** Prende un interruptor si está apagado. */
async function prender(page: Page, nombre: string) {
  const interruptor = page.getByRole('switch', { name: nombre });
  await esperarHidratacion(interruptor);
  if ((await interruptor.getAttribute('aria-checked')) !== 'true') await interruptor.click();
  await expect(interruptor).toHaveAttribute('aria-checked', 'true');
}

async function completarCategoria(page: Page, nombre: string) {
  await page.goto('/admin/menu/categorias/nueva');
  await esperarHidratacion(page.getByLabel('Nombre', { exact: true }));
  await page.getByLabel('Nombre', { exact: true }).fill(nombre);
  await page.getByLabel('Subtítulo').fill('Hecho hoy');
  await elegirOpcion(page, '☕');
  await seVendePor(page, 0).fill('Mediano');
  // «Otra» suma una forma vacía; los atajos suman las de siempre ya escritas.
  await page.getByRole('button', { name: 'Otra', exact: true }).click();
  await seVendePor(page, 1).fill('Grande');
}

// Una categoría nueva no se oculta: sale en la carta apenas tenga un producto con precio.
test('crea una categoria con foto y dos formas de venta; sin productos no sale en la carta', async ({
  page,
}) => {
  const nombre = nombreNuevo();
  await completarCategoria(page, nombre);
  // «Foto» es un botón que abre el selector de archivos, como lo toca una persona.
  // Pedido 246: el botón dice qué hace en español, no el texto del navegador.
  await expect(page.getByText('Elegir foto', { exact: true })).toBeVisible();
  const selector = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Foto' }).click();
  // Con una conexión lenta: mientras sube, no deja guardar sin la foto (pedido 242).
  await page.route('**/storage/v1/object/**', async (ruta) => {
    await new Promise((listo) => setTimeout(listo, 2_000));
    await ruta.continue();
  });
  await (await selector).setFiles('e2e/archivos/foto-de-prueba.jpg');
  await expect(page.getByRole('button', { name: 'Subiendo la foto...' })).toBeDisabled();
  await expect(page.getByRole('img', { name: `Foto de ${nombre}` })).toBeVisible();
  await page.getByRole('button', { name: 'Crear categoría' }).click();
  await expect(page).toHaveURL(/\/admin\/menu$/);
  categorias.push(await idDeCategoriaPorNombre(nombre));
  const bloque = page.getByRole('region', { name: nombre });
  await expect(bloque).toContainText('Sin productos · Mediano, Grande');
  await expect(bloque.getByRole('button', { name: `Ocultar ${nombre}` })).toBeVisible();
  await page.goto('/');
  await expect(page.getByText(nombre)).toHaveCount(0);
});

test('con el mismo precio para todos pide un monto por forma de venta', async ({ page }) => {
  const nombre = nombreNuevo();
  await completarCategoria(page, nombre);
  await prender(page, 'Mismo precio para todos los productos');
  await precioParaTodos(page, 0).fill('1500,50');
  await page.getByRole('button', { name: 'Crear categoría' }).click();
  await expect(page.getByText('Escribí el precio en pesos, sin centavos.')).toBeVisible();
  await precioParaTodos(page, 0).fill('1500');
  // Los puntos de miles se ponen solos (pedido 165).
  await expect(precioParaTodos(page, 0)).toHaveValue('1.500');
  await page.getByRole('button', { name: 'Crear categoría' }).click();
  await expect(page).toHaveURL(/\/admin\/menu$/);
  categorias.push(await idDeCategoriaPorNombre(nombre));
});

test('editar una categoria se lee simple: como se vende, con el precio al lado', async ({
  page,
}, info) => {
  const categoria = await sembrarCategoria({ presentaciones: ['Docena'], compartidos: [2000000] });
  categorias.push(categoria.id);
  await page.goto(`/admin/menu/categorias/${categoria.id}`);
  await expect(
    page.getByRole('switch', { name: 'Mismo precio para todos los productos' }),
  ).toHaveAttribute('aria-checked', 'true');
  await expect(
    page.getByText('Prendido, el precio de cada forma se carga acá una sola vez.'),
  ).toBeVisible();
  const formas = page.getByRole('group', { name: 'Cómo se vende' });
  await expect(formas.getByText('Se vende por', { exact: true })).toBeVisible();
  await expect(formas.getByText('Precio para todos', { exact: true })).toBeVisible();
  // La pantalla entra animada: se mide hasta que quedó quieta. Al lado desde 768 px; en el
  // celular, el precio va debajo.
  const alLado = info.project.name === 'computadora';
  await expect(async () => {
    const nombre = await seVendePor(page, 0).boundingBox();
    const precio = await precioParaTodos(page, 0).boundingBox();
    if (alLado) expect(Math.abs(nombre!.y - precio!.y)).toBeLessThan(2);
    else expect(precio!.y).toBeGreaterThan(nombre!.y + nombre!.height - 1);
    const titulo = await formas.getByText('Precio para todos', { exact: true }).boundingBox();
    expect(Math.abs(titulo!.x - precio!.x)).toBeLessThan(2);
  }).toPass();
  await expect(page.getByRole('main')).not.toContainText(/presentaci|compartido/i);
});

test('marca el nombre que falta', async ({ page }) => {
  await page.goto('/admin/menu/categorias/nueva');
  await esperarHidratacion(page.getByRole('button', { name: 'Crear categoría' }));
  await page.getByRole('button', { name: 'Crear categoría' }).click();
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveAccessibleDescription(
    'Escribí el nombre.',
  );
});

test('sacar una forma de venta avisa que productos se ocultan y, al confirmar, los oculta', async ({
  page,
}) => {
  const categoria = await sembrarCategoria({ presentaciones: ['Unidad', 'Docena'] });
  categorias.push(categoria.id);
  const producto = await sembrarProducto(categoria, { precios: [null, 900000] });
  await page.goto(`/admin/menu/categorias/${categoria.id}`);
  await esperarHidratacion(page.getByRole('button', { name: 'Quitar la forma de venta 2' }));
  await page.getByRole('button', { name: 'Quitar la forma de venta 2' }).click();
  // El tacho pregunta antes: se pierden sus precios, recetas y packaging (pedido 242).
  const pregunta = page.getByRole('alertdialog');
  await expect(pregunta).toContainText('¿Quitar Docena?');
  await pregunta.getByRole('button', { name: 'Volver' }).click();
  await expect(page.getByLabel('Se vende por')).toHaveCount(2);
  await page.getByRole('button', { name: 'Quitar la forma de venta 2' }).click();
  await pregunta.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByLabel('Se vende por')).toHaveCount(1);
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(pregunta).toContainText(
    'Estos productos se van a ocultar porque quedan sin precio:',
  );
  await expect(pregunta.getByRole('listitem').filter({ hasText: producto.nombre })).toBeVisible();
  await pregunta.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page).toHaveURL(/\/admin\/menu$/);
  // Sin precio el estado dice «Sin precio»; oculto, ofrece mostrarlo.
  await expect(fila(page, producto.nombre)).toContainText('Sin precio');
  await expect(
    fila(page, producto.nombre).getByRole('button', { name: `Mostrar ${producto.nombre}` }),
  ).toBeVisible();
});

test('una categoria que no existe da 404', async ({ page }) => {
  await page.goto(`/admin/menu/categorias/${randomUUID()}`);
  await esperarNoEncontrado(page);
});

test('guarda una captura del formulario de categoria', async ({ page }, info) => {
  await page.goto('/admin/menu/categorias/nueva');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `e2e/capturas/menu-categoria-${info.project.name}.png`,
    fullPage: true,
  });
});

// En el panel, los productos de cada categoría son una tabla desde 1024 px y tarjetas más
// angosto; en la carta pública, una lista. Vale la que esté a la vista.
function fila(page: Page, nombre: string) {
  return page.getByRole('row').or(page.getByRole('listitem')).filter({ hasText: nombre });
}

async function completarProducto(page: Page, categoria: string, nombre: string) {
  await page.goto('/admin/menu/productos/nuevo');
  await esperarHidratacion(page.getByLabel('Categoría'));
  await page.getByLabel('Categoría').selectOption({ label: categoria });
  await page.getByLabel('Nombre', { exact: true }).fill(nombre);
  await page.getByLabel('Descripción').fill('Hecho con manteca.');
  // La etiqueta se elige en pastillas.
  await elegirOpcion(page, 'Nuevo');
}

test('crea un producto con precio y se ve en el menu publico', async ({ page }) => {
  const categoria = await sembrarCategoria({ presentaciones: ['Mediano', 'Grande'] });
  categorias.push(categoria.id);
  const nombre = nombreNuevo();
  await completarProducto(page, categoria.nombre, nombre);
  await page.getByLabel('Precio de Grande').fill('4200');
  await prender(page, 'Se muestra en el menú');
  await page.getByRole('button', { name: 'Crear producto' }).click();
  await expect(page).toHaveURL(/\/admin\/menu$/);
  await page.goto('/');
  const fila = page
    .getByRole('region', { name: categoria.nombre })
    .getByRole('listitem')
    .filter({ hasText: nombre });
  await expect(fila).toContainText('$4.200');
  await expect(fila).toContainText('Nuevo');
});

test('editar el precio cambia el menu publico', async ({ page }) => {
  const categoria = await sembrarCategoria();
  categorias.push(categoria.id);
  const producto = await sembrarProducto(categoria, { precios: [100000] });
  await page.goto(`/admin/menu/productos/${producto.id}`);
  await esperarHidratacion(page.getByLabel('Precio de Unidad'));
  await page.getByLabel('Precio de Unidad').fill('1300');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/menu$/);
  await page.goto('/');
  await expect(fila(page, producto.nombre)).toContainText('$1.300');
});

test('un producto visible sin precio pide confirmar y queda oculto', async ({ page }) => {
  const categoria = await sembrarCategoria();
  categorias.push(categoria.id);
  const nombre = nombreNuevo();
  await completarProducto(page, categoria.nombre, nombre);
  await expect(page.getByText('Vacío queda sin precio.')).toBeVisible();
  await prender(page, 'Se muestra en el menú');
  await page.getByRole('button', { name: 'Crear producto' }).click();
  await expect(page.getByRole('alertdialog')).toContainText(nombre);
  // Un doble clic apurado no puede crear el producto dos veces.
  await page.getByRole('button', { name: 'Confirmar' }).dblclick();
  await expect(fila(page, nombre)).toHaveCount(1);
  await expect(fila(page, nombre)).toContainText('Sin precio');
  await expect(fila(page, nombre).getByRole('button', { name: `Mostrar ${nombre}` })).toBeVisible();
});

test('cambiar de categoria cambia los precios que se piden', async ({ page }) => {
  const facturas = await sembrarCategoria({ presentaciones: ['Docena'], compartidos: [2000000] });
  const cafe = await sembrarCategoria({ presentaciones: ['Mediano', 'Grande'] });
  categorias.push(facturas.id, cafe.id);
  await page.goto('/admin/menu/productos/nuevo');
  await esperarHidratacion(page.getByLabel('Categoría'));
  await page.getByLabel('Categoría').selectOption({ label: facturas.nombre });
  await expect(page.getByText(`Vacío usa el de ${facturas.nombre}: $20.000.`)).toBeVisible();
  await page.getByLabel('Categoría').selectOption({ label: cafe.nombre });
  await expect(page.getByLabel('Precio de Mediano')).toBeVisible();
  await expect(page.getByLabel('Precio de Docena')).toHaveCount(0);
});

test('un precio que pisa el de la categoria pide confirmar antes de guardarse', async ({
  page,
}) => {
  const categoria = await sembrarCategoria({
    presentaciones: ['Docena', 'Unidad'],
    compartidos: [2000000, null],
  });
  categorias.push(categoria.id);
  const nombre = nombreNuevo();
  await completarProducto(page, categoria.nombre, nombre);
  await page.getByLabel('Precio de Docena').fill('22000');
  await page.getByRole('button', { name: 'Crear producto' }).click();
  const aviso = page.getByRole('alertdialog');
  await expect(aviso).toContainText(`Este producto está tomando el precio de ${categoria.nombre}`);
  await expect(aviso).toContainText('Docena: $22.000 en lugar de $20.000');
  await expect(aviso).toContainText('¿Seguro que querés pisarlo?');
  await aviso.getByRole('button', { name: 'Volver' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/productos\/nuevo$/);
  await page.getByRole('button', { name: 'Crear producto' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirmar' }).click();
  await expect(page).toHaveURL(/\/admin\/menu$/);
  // El precio propio lo dice con palabras (pedido 214).
  await expect(fila(page, nombre)).toContainText('Docena $22.000 · propio');
});

test('cambiar un precio que ya era propio se guarda sin preguntar', async ({ page }) => {
  const categoria = await sembrarCategoria({
    presentaciones: ['Docena'],
    compartidos: [2000000],
  });
  categorias.push(categoria.id);
  const producto = await sembrarProducto(categoria, { precios: [2200000] });
  await page.goto(`/admin/menu/productos/${producto.id}`);
  await esperarHidratacion(page.getByLabel('Precio de Docena'));
  await page.getByLabel('Precio de Docena').fill('23000');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/menu$/);
  await expect(fila(page, producto.nombre)).toContainText('Docena $23.000 · propio');
});

test('un precio con centavos se explica; los puntos de miles se ponen solos (pedido 165)', async ({
  page,
}) => {
  const categoria = await sembrarCategoria();
  categorias.push(categoria.id);
  await completarProducto(page, categoria.nombre, nombreNuevo());
  await page.getByLabel('Precio de Unidad').fill('1500');
  await expect(page.getByLabel('Precio de Unidad')).toHaveValue('1.500');
  await page.getByLabel('Precio de Unidad').fill('1500,50');
  await page.getByRole('button', { name: 'Crear producto' }).click();
  await expect(page.getByLabel('Precio de Unidad')).toHaveAccessibleDescription(/sin centavos/);
  await expect(aviso(page)).toHaveCount(0);
});
