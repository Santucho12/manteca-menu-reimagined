import { expect, test, type Locator, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { sumarDias } from '../src/lib/reportes/periodos';
import { diaLibre } from '../tests/cierres-de-prueba';
import {
  borrarCategoriasConSusGastos,
  sembrarCategoriaDeGasto,
  sembrarPorPagar,
} from '../tests/gastos-de-prueba';
import { borrarVentas, sembrarVentasParaPaginar } from '../tests/ventas-de-prueba';
import { SESIONES, filasDeProximos } from './ayudas';

test.use({ storageState: SESIONES.admin });

// Una vez alcanza: cada bloque fija su propio tamaño y su forma de tocar.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'computadora', 'El tamaño lo fija cada bloque');
});

const alto = (elemento: Locator) => elemento.evaluate((n) => (n as HTMLElement).offsetHeight);
const arriba = async (elemento: Locator) => (await elemento.boundingBox())?.y ?? -1;

// El achique del panel y los espacios que lo rodean, como los calcula el navegador.
const medidasDelPanel = (page: Page) =>
  page.evaluate(() => {
    const principal = document.querySelector('main')!;
    return {
      zoom: getComputedStyle(document.documentElement).zoom,
      costado: getComputedStyle(principal).paddingLeft,
      bajoElTitulo: getComputedStyle(principal.querySelector('header')!).marginBottom,
    };
  });

// La lista de ventas con dos páginas, de un día propio: no depende de lo que tenga el mes en curso.
async function verVentasConPaginas(page: Page, mirar: () => Promise<void>) {
  const fecha = diaLibre();
  const ventas = await sembrarVentasParaPaginar(fecha);
  try {
    await page.goto(`/admin/ventas?desde=${fecha}&hasta=${fecha}`);
    await mirar();
  } finally {
    await borrarVentas(ventas);
  }
}

// Ningún filtro de Ventas pasa el borde derecho de su tarjeta.
async function filtrosAdentro(page: Page) {
  await page.goto('/admin/ventas');
  const bloque = page.getByRole('region', { name: 'Ventas', exact: true });
  const caja = (await bloque.boundingBox())!;
  for (const filtro of await bloque.getByRole('combobox').all()) {
    const borde = (await filtro.boundingBox())!;
    expect(borde.x + borde.width).toBeLessThanOrEqual(caja.x + caja.width + 1);
  }
}

// La pantalla entra animada: se mide hasta que quedó quieta.
async function mismaFila(page: Page, ruta: string, campos: [Locator, Locator][]) {
  await page.goto(ruta);
  for (const [a, b] of campos) {
    await expect(async () => {
      expect(Math.abs((await arriba(a)) - (await arriba(b)))).toBeLessThan(2);
    }).toPass();
  }
}

test.describe('en una tablet, con el dedo', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true });

  test('conserva el tamaño y los espacios de siempre', async ({ page }) => {
    await page.goto('/admin/ventas');
    // Debajo del título, el aire de la escena del rediseño (space-y-7).
    expect(await medidasDelPanel(page)).toEqual({
      zoom: '0.95',
      costado: '32px',
      bajoElTitulo: '28px',
    });
  });

  test('la ayuda de cada pantalla se toca sin errarle', async ({ page }) => {
    await page.goto('/admin/gastos');
    const ayuda = page.getByRole('button', { name: 'Cómo funciona esta pantalla' });
    expect(await alto(ayuda)).toBeGreaterThanOrEqual(44);
  });

  // Sin «Ir a la página» desde el rediseño: anterior y siguiente, con la página en el medio.
  test('la paginación se toca sin errarle', async ({ page }) => {
    await verVentasConPaginas(page, async () => {
      const siguiente = page.getByRole('link', { name: 'Página siguiente' });
      expect(await alto(siguiente)).toBeGreaterThanOrEqual(44);
    });
  });

  // Pagados está a la vista (pedido 206) y ya no tiene la pastilla de Fijos.
  test('el mes de Pagados se toca sin errarle', async ({ page }) => {
    await page.goto('/admin/gastos');
    expect(await alto(page.getByRole('link', { name: 'Mes anterior' }))).toBeGreaterThanOrEqual(44);
  });

  test('el ojo de la contraseña se toca sin errarle', async ({ page }) => {
    await page.goto('/admin/cuenta');
    const ojo = page.getByRole('button', { name: 'Mostrar contraseña actual' });
    expect(await alto(ojo)).toBeGreaterThanOrEqual(44);
  });

  test('las acciones del menú y de las formas de venta se tocan sin errarle', async ({ page }) => {
    await page.goto('/admin/menu');
    const editar = page.getByRole('main').locator('li a[aria-label^="Editar"]').first();
    expect(await alto(editar)).toBeGreaterThanOrEqual(44);
    await page.goto('/admin/menu/categorias/nueva');
    const quitar = page.getByRole('button', { name: 'Quitar la forma de venta 1' });
    expect(await alto(quitar)).toBeGreaterThanOrEqual(44);
  });

  test('las acciones de los tipos de venta se tocan sin errarle', async ({ page }) => {
    await page.goto('/admin/ventas/canales');
    const editar = page.getByRole('link', { name: /^Editar / }).first();
    expect(await alto(editar)).toBeGreaterThanOrEqual(44);
  });

  test('los botones de las tarjetas y los de peligro se tocan sin errarle', async ({ page }) => {
    await page.goto('/admin');
    const anio = page.getByRole('button', { name: 'Ver todo el año' });
    expect(await alto(anio)).toBeGreaterThanOrEqual(44);
    await page.goto('/admin/caja');
    const otraPersona = page.getByRole('button', { name: '¿No sos vos?' });
    expect(await alto(otraPersona)).toBeGreaterThanOrEqual(44);
  });

  test('pagar, no pagar y quitar un producto se tocan sin errarle', async ({ page }) => {
    const categoria = await sembrarCategoriaDeGasto();
    try {
      const vencimiento = sumarDias(diaEnArgentina(new Date()), 2);
      await sembrarPorPagar({
        categoriaId: categoria.id,
        descripcion: 'Factura chica',
        vencimiento,
      });
      await page.goto('/admin/gastos');
      // A 768 px Próximos pagos va en tarjetas; si hay muchas, detrás de «Ver N más».
      const fila = (await filasDeProximos(page)).filter({ hasText: 'Factura chica' });
      const pagar = fila.first().getByRole('button', { name: 'Marcar como pago' });
      expect(await alto(pagar)).toBeGreaterThanOrEqual(44);
      expect(
        await alto(fila.first().getByRole('button', { name: 'No se paga' })),
      ).toBeGreaterThanOrEqual(44);
    } finally {
      await borrarCategoriasConSusGastos([categoria.id]);
    }
  });

  // El botón Nuevo del Menú se llama Crear; «Ir a la página» ya no existe.
  test('los botones de encabezado se tocan sin errarle', async ({ page }) => {
    await page.goto('/admin/menu');
    expect(await alto(page.getByRole('button', { name: 'Crear' }))).toBeGreaterThanOrEqual(44);
    expect(await alto(page.getByRole('link', { name: 'Aumentar precios' }))).toBeGreaterThanOrEqual(
      44,
    );
  });

  test('el menú de cada cuenta y Sumar de Tipos de venta se tocan sin errarle', async ({
    page,
  }) => {
    await page.goto('/admin/usuarios');
    const menu = page.getByRole('button', { name: 'Más acciones' }).first();
    expect(await alto(menu)).toBeGreaterThanOrEqual(44);
    expect(await menu.evaluate((n) => (n as HTMLElement).offsetWidth)).toBeGreaterThanOrEqual(44);
    await page.goto('/admin/ventas/canales');
    expect(await alto(page.getByRole('button', { name: 'Sumar' }))).toBeGreaterThanOrEqual(44);
  });

  test('un interruptor responde aunque el dedo caiga apenas afuera', async ({ page }) => {
    await page.goto('/admin/ventas/canales');
    const caja = (await page.getByRole('switch').first().boundingBox())!;
    const tocado = await page.evaluate(
      ([x, y]) => Boolean(document.elementFromPoint(x!, y!)?.closest('[role="switch"]')),
      [caja.x + caja.width / 2, caja.y - 8],
    );
    expect(tocado).toBe(true);
  });

  // Los filtros son pastillas que bajan de renglón cuando no entran: ninguno se sale.
  test('los filtros bajan de renglón sin salirse de su tarjeta', async ({ page }) => {
    await filtrosAdentro(page);
  });

  test('las cuentas van en dos columnas', async ({ page }) => {
    const cuentas = page.getByRole('list', { name: 'Cuentas' }).getByRole('listitem');
    await mismaFila(page, '/admin/usuarios', [[cuentas.nth(0), cuentas.nth(1)]]);
  });
});

test.describe('en la computadora, con mouse', () => {
  test('conserva el tamaño y los espacios de siempre', async ({ page }) => {
    await page.goto('/admin/ventas');
    expect(await medidasDelPanel(page)).toEqual({
      zoom: '0.95',
      costado: '40px',
      bajoElTitulo: '28px',
    });
  });

  test('Hoy y Ayer tienen el alto del campo de fecha', async ({ page }) => {
    await page.goto('/admin/gastos/nuevo');
    const hoy = page.getByRole('button', { name: 'Hoy', exact: true });
    const fecha = page.getByLabel('Fecha');
    expect(await alto(hoy)).toBe(await alto(fecha));
  });

  test('los filtros bajan de renglón sin salirse de su tarjeta', async ({ page }) => {
    await filtrosAdentro(page);
  });
});
