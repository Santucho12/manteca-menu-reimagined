import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  borrarVentas,
  idsDeCanalesLlamados,
  sembrarCanal,
  sembrarVenta,
} from '../tests/ventas-de-prueba';
import { borrarMenuDePrueba, sembrarCategoria, sembrarProducto } from '../tests/menu-de-prueba';
import {
  SESIONES,
  abrirVender,
  aviso,
  formaDelProducto,
  irAlCobro,
  ventanaDeCobro,
} from './ayudas';

test.use({ storageState: SESIONES.admin });

let nombres: string[] = [];
let ventas: string[] = [];
let categorias: string[] = [];
test.afterEach(async () => {
  await borrarVentas(ventas, { canales: await idsDeCanalesLlamados(nombres) });
  await borrarMenuDePrueba(categorias);
  nombres = [];
  ventas = [];
  categorias = [];
});

// El tipo de venta se elige en la ventana de cobro de Vender: hace falta algo en la cuenta. Va un
// producto propio de la prueba, que se borra al terminar; no se cobra nada.
async function tiposEnElCobro(page: Page) {
  const categoria = await sembrarCategoria({ presentaciones: ['Unidad'], compartidos: [100000] });
  categorias.push(categoria.id);
  const producto = await sembrarProducto(categoria, { precios: [null] });
  await abrirVender(page);
  await page
    .getByRole('navigation', { name: 'Categorías' })
    .getByRole('button', { name: categoria.nombre })
    .click();
  await formaDelProducto(page, producto.nombre, 'Unidad').click();
  await irAlCobro(page);
  return ventanaDeCobro(page).getByRole('group', { name: 'Tipo de venta' });
}

function nuevoNombre(): string {
  const nombre = `Canal ${randomUUID().slice(0, 8)}`;
  nombres.push(nombre);
  return nombre;
}

function fila(page: Page, texto: string) {
  return page
    .getByRole('list', { name: 'Tipos de venta' })
    .getByRole('listitem')
    .filter({ hasText: texto });
}

async function sumar(page: Page, nombre: string) {
  await page.goto('/admin/ventas/canales');
  await page.getByLabel('Nombre del tipo de venta nuevo').fill(nombre);
  await page.getByRole('button', { name: 'Sumar' }).click();
}

test('suma un canal y aparece en Vender', async ({ page }) => {
  const nombre = nuevoNombre();
  await sumar(page, nombre);
  await expect(fila(page, nombre)).toHaveCount(1);
  // Desde el pedido 102 no hay carga a mano: el tipo de venta se elige en Vender.
  const tipos = await tiposEnElCobro(page);
  await expect(tipos.getByRole('button', { name: nombre, exact: true })).toHaveCount(1);
});

test('no repite un nombre', async ({ page }) => {
  await sumar(page, 'cheaf');
  await expect(aviso(page)).toHaveText('Ya hay un tipo de venta con ese nombre.');
});

test('cada canal tiene editar, un interruptor para activarlo y borrar, a la vista', async ({
  page,
}) => {
  const nombre = nuevoNombre();
  await sumar(page, nombre);
  const canal = fila(page, nombre);
  await expect(canal.getByRole('link', { name: `Editar ${nombre}` })).toBeVisible();
  const interruptor = canal.getByRole('switch', { name: `Tipo de venta ${nombre} activo` });
  // Pedido 246: en el celular, el interruptor se entiende sin la columna de la compu.
  await expect(canal.getByText('Se ofrece', { exact: true })).toBeVisible();
  await expect(interruptor).toHaveAttribute('aria-checked', 'true');
  await interruptor.click();
  await expect(interruptor).toHaveAttribute('aria-checked', 'false');
  await expect(canal).toContainText('Apagado');
  // Apagado, no se ofrece al cobrar.
  const tipos = await tiposEnElCobro(page);
  await expect(tipos.getByRole('button', { name: nombre, exact: true })).toHaveCount(0);
  await page.goto('/admin/ventas/canales');
  await fila(page, nombre)
    .getByRole('switch', { name: `Tipo de venta ${nombre} activo` })
    .click();
  await expect(fila(page, nombre)).not.toContainText('Apagado');
});

test('borra un canal sin ventas, y uno con ventas pide desactivarlo', async ({ page }) => {
  const nombre = nuevoNombre();
  await sumar(page, nombre);
  await fila(page, nombre)
    .getByRole('button', { name: `Borrar ${nombre}` })
    .click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Borrar', exact: true }).click();
  await expect(fila(page, nombre)).toHaveCount(0);
  // Un tipo propio con una venta: no depende de que la base tenga ventas de Cheaf ni lo borra.
  const conVentas = await sembrarCanal(true, nuevoNombre());
  ventas.push((await sembrarVenta({ canalId: conVentas.id })).id);
  await page.goto('/admin/ventas/canales');
  await fila(page, conVentas.nombre)
    .getByRole('button', { name: `Borrar ${conVentas.nombre}` })
    .click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Borrar', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toContainText('ya tiene ventas');
});

test('renombra, apaga y vuelve a prender', async ({ page }) => {
  const nombre = nuevoNombre();
  await sumar(page, nombre);
  await fila(page, nombre).getByRole('link', { name: nombre, exact: true }).click();
  const otro = nuevoNombre();
  // «Nombre» es también el título de su bloque: se pide el campo. Exacto, para que espere la
  // ficha y no escriba en «Nombre del tipo de venta nuevo» de la lista, que en el celular sigue
  // a la vista mientras la ficha carga.
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill(otro);
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/ventas\/canales$/);
  await fila(page, otro).getByRole('link', { name: otro, exact: true }).click();
  // En su ficha se prende o se apaga con un interruptor que dice qué pasa en Vender.
  await page.getByRole('switch', { name: 'Se ofrece en Vender' }).click();
  await expect(page.getByRole('switch', { name: 'No se ofrece en Vender' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await page.getByRole('switch', { name: 'No se ofrece en Vender' }).click();
  await expect(page.getByRole('switch', { name: 'Se ofrece en Vender' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});
