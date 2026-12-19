import { expect, test, type Locator } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { sumarDias } from '../src/lib/reportes/periodos';
import { diaLibre } from '../tests/cierres-de-prueba';
import {
  borrarCategoriasConSusGastos,
  sembrarCategoriaDeGasto,
  sembrarRecurrente,
} from '../tests/gastos-de-prueba';
import { borrarVentas, sembrarVentasParaPaginar } from '../tests/ventas-de-prueba';
import { SESIONES, filasDeProximos } from './ayudas';

test.use({ storageState: SESIONES.admin });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'celular', 'Estas medidas son las del celular');
});

const anchoDe = async (elemento: Locator) => (await elemento.boundingBox())?.width ?? 0;
const altoDe = async (elemento: Locator) => (await elemento.boundingBox())?.height ?? 0;
const altoSinEscala = (elemento: Locator) =>
  elemento.evaluate((n) => (n as HTMLElement).offsetHeight);

/** Ningun texto se corta: lo que no entra haria que el contenido sea mas ancho que su caja. */
async function sinCortes(textos: Locator) {
  const cortados = await textos.evaluateAll((nodos) =>
    nodos.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent),
  );
  expect(cortados).toEqual([]);
}

test('Salir se puede tocar con el dedo', async ({ page }) => {
  await page.goto('/admin');
  const salir = page.getByRole('button', { name: 'Salir' }).last();
  // offsetHeight: la barra entra animada y boundingBox mediria la escala del momento.
  expect(await salir.evaluate((n) => (n as HTMLElement).offsetHeight)).toBeGreaterThanOrEqual(44);
});

test('la leyenda de la torta de Inicio muestra los nombres enteros', async ({ page }) => {
  await page.goto('/admin');
  await sinCortes(page.getByRole('list', { name: 'Gastos por categoría' }).locator('li span'));
});

test('los montos de las tarjetas de Gastos entran en la tarjeta', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/admin/gastos');
  const tarjetas = page.locator('button:has(> strong)');
  const montosAnchos = await tarjetas.evaluateAll((nodos) =>
    nodos.filter((n) => {
      const monto = n.querySelector('strong') as HTMLElement;
      const estilo = getComputedStyle(n);
      const lugar =
        n.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
      const medida = document.createRange();
      medida.selectNodeContents(monto);
      return medida.getBoundingClientRect().width > lugar;
    }),
  );
  expect(montosAnchos).toHaveLength(0);
});

test('en el menú, el texto del producto usa todo el ancho de la fila', async ({ page }) => {
  await page.goto('/admin/menu');
  const enlace = page.locator('li a[href*="/admin/menu/productos/"]').first();
  const fila = enlace.locator('xpath=ancestor::li[1]');
  // Los botones van debajo del texto (pedido 206): el texto ocupa lo que dejan la ficha y la flecha.
  const texto = enlace.locator('xpath=ancestor::div[1]');
  expect(await anchoDe(texto)).toBeGreaterThan((await anchoDe(fila)) * 0.6);
  const editar = fila.locator('a[aria-label^="Editar"]');
  expect((await editar.boundingBox())!.y).toBeGreaterThan((await enlace.boundingBox())!.y);
});

test('las tarjetas de usuarios no guardan lugar vacío', async ({ page }) => {
  await page.goto('/admin/usuarios');
  const tarjeta = page.getByRole('listitem').filter({ hasText: 'Prueba Admin' }).first();
  // Desde el pedido 218 el estado va debajo del email y la tarjeta mide unos 177 px. Una fila
  // guardada para el rol, que la propia cuenta no tiene, la llevaría por encima de 220.
  expect(await altoDe(tarjeta)).toBeLessThan(185);
});

test('las acciones del menú se tocan sin errarle', async ({ page }) => {
  await page.goto('/admin/menu');
  const accion = page.getByRole('main').locator('li a[aria-label^="Editar"]').first();
  expect(await accion.evaluate((n) => (n as HTMLElement).offsetHeight)).toBeGreaterThanOrEqual(40);
});

test('la paginación se toca sin errarle', async ({ page }) => {
  // Dos páginas de ventas de un día propio: no depende de lo que tenga el mes en curso.
  const fecha = diaLibre();
  const ventas = await sembrarVentasParaPaginar(fecha);
  try {
    await page.goto(`/admin/ventas?desde=${fecha}&hasta=${fecha}`);
    // Sin «Ir a la página» desde el rediseño: anterior y siguiente, con la página en el medio.
    const siguiente = page.getByRole('link', { name: 'Página siguiente' });
    expect(await altoSinEscala(siguiente)).toBeGreaterThanOrEqual(40);
  } finally {
    await borrarVentas(ventas);
  }
});

test.describe('con un fijo en Próximos pagos', () => {
  let categoria = '';
  let nombreDeCategoria = '';
  test.beforeEach(async () => {
    const sembrada = await sembrarCategoriaDeGasto();
    categoria = sembrada.id;
    nombreDeCategoria = sembrada.nombre;
    const vencimiento = sumarDias(diaEnArgentina(new Date()), 3);
    await sembrarRecurrente({ categoria: sembrada.nombre, primerVencimiento: vencimiento });
  });
  test.afterEach(async () => {
    await borrarCategoriasConSusGastos([categoria]);
  });

  test('los botones de una ventana mantienen su alto', async ({ page }) => {
    await page.goto('/admin/gastos');
    await page.getByRole('button', { name: 'Marcar como pago' }).first().click();
    const anotar = page.getByRole('button', { name: 'Anotar el pago' });
    const cancelar = page.getByRole('dialog').getByRole('button', { name: 'Cancelar' });
    expect(await altoSinEscala(anotar)).toBeGreaterThanOrEqual(44);
    expect(await altoSinEscala(cancelar)).toBeGreaterThanOrEqual(44);
  });

  test('en Próximos pagos, la etiqueta de un fijo entra en un renglón', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/admin/gastos');
    // En la tarjeta del celular la frecuencia va en su pastilla, debajo de cuándo vence (pedido
    // 211). Si hay muchos, el fijo queda detrás de «Ver N más».
    const fila = (await filasDeProximos(page)).filter({ hasText: nombreDeCategoria });
    await expect(fila).toContainText('En 3 días');
    const etiqueta = fila.getByText('Todos los meses', { exact: true });
    await expect(etiqueta).toBeVisible();
    expect(await altoDe(etiqueta)).toBeLessThan(30);
  });
});

test('las flechas de las formas de venta se tocan sin errarle', async ({ page }) => {
  await page.goto('/admin/menu/categorias/nueva');
  const quitar = page.getByRole('button', { name: 'Quitar la forma de venta 1' });
  expect(await altoSinEscala(quitar)).toBeGreaterThanOrEqual(40);
});

test('en el celular todo se ve un poco más chico y con más aire', async ({ page }) => {
  await page.goto('/admin/ventas');
  // La escena del rediseño: el aire bajo el título y entre bloques es el de su space-y-7, y
  // las cifras de arriba van en una grilla (sin la grilla de tarjetas de antes).
  const medidas = await page.evaluate(() => {
    const principal = document.querySelector('main')!;
    const encabezado = principal.querySelector('header')!;
    return {
      zoom: getComputedStyle(document.documentElement).zoom,
      costado: getComputedStyle(principal).paddingLeft,
      bajoElTitulo: getComputedStyle(encabezado).marginBottom,
    };
  });
  expect(medidas).toEqual({ zoom: '0.9', costado: '20px', bajoElTitulo: '28px' });
});

test('los botones de arriba bajan de renglón en vez de cortarse', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/admin/ventas');
  for (const nombre of ['Vender', 'Tipos de venta']) {
    const boton = (await page.getByRole('link', { name: nombre }).boundingBox())!;
    expect(boton.x + boton.width).toBeLessThanOrEqual(360);
  }
  await page.goto('/admin/caja/control');
  const diferencia = page.getByRole('button', { name: 'Ajustes de caja' });
  const caja = (await diferencia.boundingBox())!;
  expect(caja.x + caja.width).toBeLessThanOrEqual(360);
});

test('las etiquetas de las tarjetas de Inicio entran enteras', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/admin');
  await expect(page.getByRole('term').first()).toBeVisible();
  await sinCortes(page.getByRole('term'));
});
