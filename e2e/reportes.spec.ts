import { expect, test, type Page } from '@playwright/test';
import { borrarDiasSinAbrir, sembrarDiaSinAbrir } from '../tests/cierres-de-prueba';
import { sembrarVentaConRenglones } from '../tests/reportes-de-prueba';
import {
  borrarVentas,
  idDeCanal,
  productoParaVender,
  sembrarVentaConPago,
} from '../tests/ventas-de-prueba';
import { SESIONES } from './ayudas';
import {
  borrarJulio,
  borrarReportes,
  PERIODO_E2E,
  sembrarJulio,
  sembrarReportes,
  type SiembraDeReportes,
} from './reportes-de-prueba';

test.use({ storageState: SESIONES.admin });

let siembra: SiembraDeReportes;
test.beforeAll(async () => {
  siembra = await sembrarReportes();
});
test.afterAll(async () => {
  await borrarReportes(siembra);
});

// Cada número sale de la siembra de reportes-de-prueba.ts, hecho a mano.
const DE_ABRIL = `desde=${PERIODO_E2E.desde}&hasta=${PERIODO_E2E.hasta}`;
const APARTADOS = ['Ventas', 'Cobros', 'Productos', 'Gastos', 'Caja y equipo', 'Balance'];
const nombreDe = (producto: { texto: string }) => producto.texto.split(' · ')[0]!;
const fila = (page: Page, tabla: string, texto: string | RegExp) =>
  page.getByRole('table', { name: tabla }).getByRole('row').filter({ hasText: texto });
const abrir = (page: Page, apartado: string) =>
  page.goto(`/admin/reportes/${apartado}?${DE_ABRIL}`);

test.describe('en la computadora', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'computadora', 'Las tablas son de la computadora');
  });

  test('la lista lleva a los seis apartados', async ({ page }) => {
    await page.goto('/admin/reportes');
    await expect(page.getByRole('heading', { level: 1, name: 'Reportes' })).toBeVisible();
    const enlaces = page.getByRole('main').getByRole('link');
    for (const titulo of APARTADOS) {
      await expect(
        enlaces.filter({ has: page.getByRole('heading', { name: titulo, exact: true }) }),
      ).toHaveCount(1);
    }
    await enlaces.filter({ hasText: 'Cobros' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Cobros' })).toBeVisible();
  });

  test('ventas: el total, el ticket, el día, el día de la semana, la hora y el turno', async ({
    page,
  }) => {
    await abrir(page, 'ventas');
    const main = page.getByRole('main');
    await expect(main).toContainText('$5.000,00');
    await expect(main).toContainText('$2.500,00');
    await expect(fila(page, 'Por día', /03\/04\/2018/)).toContainText('$5.000,00');
    // Un solo martes de abril vendió: el promedio por día que vendió es $5.000, no $5.000 / 4.
    const martes = fila(page, 'Por día de la semana', 'Martes');
    await expect(martes).toContainText('$5.000,00');
    await expect(martes).not.toContainText('$1.250,00');
    await expect(fila(page, 'Por turno', 'Mediodía')).toContainText('70 %');
    await expect(fila(page, 'Por turno', 'Noche')).toContainText('$1.500,00');
    await expect(page.getByRole('figure', { name: 'Gráfico por hora' })).toBeVisible();
    await expect(page.getByRole('figure', { name: 'Gráfico del período' })).toBeVisible();
  });

  test('cobros: cada medio de pago con su parte', async ({ page }) => {
    await abrir(page, 'cobros');
    await expect(fila(page, 'Por medio de pago', 'Efectivo')).toContainText('$3.500,00');
    await expect(fila(page, 'Por medio de pago', 'Efectivo')).toContainText('70 %');
    await expect(fila(page, 'Por medio de pago', 'Tarjeta de débito')).toContainText('30 %');
  });

  test('cobros: cada tipo de venta con sus ventas, su monto y su parte', async ({ page }) => {
    const producto = await productoParaVender();
    const [local, encargo] = await Promise.all([idDeCanal('Local'), idDeCanal('Cheaf')]);
    const vender = (canalId: string, precioCentavos: number) =>
      sembrarVentaConRenglones({
        fecha: '2018-06-04',
        canalId,
        renglones: [{ producto, cantidad: 1, precioCentavos }],
      });
    const ventas = [
      await vender(local, 100000),
      await vender(local, 200000),
      await vender(encargo, 100000),
    ];
    try {
      await page.goto('/admin/reportes/cobros?desde=2018-06-01&hasta=2018-06-30');
      const deLocal = fila(page, 'Por tipo de venta', 'Local');
      await expect(deLocal).toContainText('$3.000,00');
      await expect(deLocal).toContainText('75 %');
      await expect(deLocal.getByRole('cell').nth(1)).toHaveText('2');
      await expect(fila(page, 'Por tipo de venta', 'Cheaf')).toContainText('25 %');
    } finally {
      await borrarVentas(ventas, { categoriasDelMenu: [producto.categoriaId] });
    }
  });

  test('productos: ventas y ganancia por producto, por categoría y lo que no se vendió', async ({
    page,
  }) => {
    await abrir(page, 'productos');
    // a: $3.000 del martes a las 10 y $1.500 de la noche menos su parte del descuento ($375).
    const a = fila(page, 'Por producto', nombreDe(siembra.a));
    await expect(a).toContainText('$4.125,00');
    await expect(a).toContainText('3 ×');
    // Nada de lo sembrado tiene receta: la ganancia no dice «ventas menos costo».
    await expect(page.getByRole('main')).toContainText('Nada de lo vendido tiene costo cargado');
    // La siembra deja once sin ventas en 2018: se abre el bloque entero.
    await page.goto(`/admin/reportes/productos?${DE_ABRIL}&abrir=sin-ventas`);
    await expect(page.getByRole('region', { name: 'Lo que no se vendió' })).toContainText(
      siembra.sinVender.nombre,
    );
    await expect(page.getByRole('region', { name: 'Lo que no se vendió' })).not.toContainText(
      nombreDe(siembra.a),
    );
    await page.getByRole('link', { name: 'Por categoría' }).click();
    await expect(page).toHaveURL(/vista=categorias/);
    await expect(page.getByRole('table', { name: 'Por categoría' })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(DE_ABRIL));
  });

  test('productos: lo que no se vendió muestra los primeros y se abre entero', async ({ page }) => {
    await abrir(page, 'productos');
    const bloque = page.getByRole('region', { name: 'Lo que no se vendió' });
    const verTodos = bloque.getByRole('link', { name: /Ver todos \(\d+\)/ });
    await expect(verTodos).toBeVisible();
    await verTodos.click();
    await expect(page).toHaveURL(/abrir=sin-ventas/);
    await expect(bloque.getByRole('link', { name: /Ver todos/ })).toHaveCount(0);
  });

  test('productos: las surtidas en su categoría y lo vendido sin el detalle de sus productos', async ({
    page,
  }) => {
    const julio = await sembrarJulio();
    try {
      await page.goto('/admin/reportes/productos?desde=2018-07-01&hasta=2018-07-31');
      // $1.000 sin productos, como una venta vieja del Excel de Fudo.
      await expect(page.getByRole('main')).toContainText(
        '$1.000,00 vendidos no tienen el detalle de sus productos',
      );
      await expect(fila(page, 'Por producto', `${julio.categoria.nombre} surtidas`)).toContainText(
        '$1.000,00',
      );
      // Los once de abril también están sin ventas en julio: se abre el bloque entero.
      await page.goto(
        '/admin/reportes/productos?desde=2018-07-01&hasta=2018-07-31&abrir=sin-ventas',
      );
      const sinVender = page.getByRole('region', { name: 'Lo que no se vendió' });
      await expect(
        sinVender.getByRole('row').filter({ hasText: julio.hermano.nombre }),
      ).toContainText('Su categoría vendió surtidas');
      await page.getByRole('link', { name: 'Por categoría' }).click();
      // $500 del producto y $1.000 de las surtidas, en la misma categoría.
      await expect(fila(page, 'Por categoría', julio.categoria.nombre)).toContainText('$1.500,00');
      await expect(page.getByRole('table', { name: 'Por categoría' })).not.toContainText(
        'Sin vincular',
      );
    } finally {
      await borrarJulio(julio);
    }
  });

  test('gastos: el total, cada día, cada categoría y cada proveedor', async ({ page }) => {
    await abrir(page, 'gastos');
    await expect(page.getByRole('main')).toContainText('$2.000,00');
    await expect(fila(page, 'Por día', /04\/04\/2018/)).toContainText('$700,00');
    await expect(fila(page, 'Por categoría', siembra.categorias[0]!.nombre)).toContainText(
      '$1.000,00',
    );
    const proveedor = fila(page, 'Por proveedor', siembra.proveedor.nombre);
    await expect(proveedor).toContainText('$1.000,00');
    await expect(proveedor).toContainText('50 %');
    await expect(fila(page, 'Por proveedor', 'Sin proveedor')).toContainText('$1.000,00');
  });

  test('caja y equipo: cada cierre, cada persona y lo que se dejó de cobrar', async ({ page }) => {
    await abrir(page, 'caja');
    const cierre = fila(page, 'Cierres por día', /10\/04\/2018/);
    await expect(cierre).toContainText('Prueba Caja');
    await expect(cierre).toContainText('$20.000,00');
    await expect(cierre).toContainText('Efectivo: sobran $10.000,00');
    const caja = fila(page, 'Por persona', 'Prueba Caja');
    await expect(caja).toContainText('$3.500,00');
    await expect(caja).toContainText('$20.000,00');
    await expect(fila(page, 'Por persona', 'Prueba Admin')).toContainText('$500,00');
    const noCobrado = page.getByRole('region', { name: 'Lo que se dejó de cobrar' });
    await expect(noCobrado).toContainText('Descuento de $500,00: Cliente frecuente');
    await expect(noCobrado).toContainText('Precio bajado $500,00: Promo');
    await expect(noCobrado).toContainText('Anulada por Prueba Admin: Cargada dos veces');
  });

  test('caja: el día sin cierre, y "No abrió" en un día que el admin marcó', async ({ page }) => {
    // El día sin cierre tiene que haber vendido en la caja: sin ventas, el local no abrió.
    const venta = await sembrarVentaConPago({ fecha: '2018-04-11', medio: 'qr', centavos: 1000 });
    const dia = '2018-09-05';
    await sembrarDiaSinAbrir({ fecha: dia });
    try {
      await page.goto('/admin/reportes/caja?desde=2018-04-10&hasta=2018-04-12');
      await expect(fila(page, 'Cierres por día', /11\/04\/2018/)).toContainText('Sin cierre');
      await page.goto(`/admin/reportes/caja?desde=${dia}&hasta=${dia}`);
      await expect(fila(page, 'Cierres por día', /05\/09\/2018/)).toContainText('No abrió');
    } finally {
      await borrarVentas([venta]);
      await borrarDiasSinAbrir([dia]);
    }
  });

  test('balance: ventas menos gastos, y lo que hay que vender para cubrir los fijos', async ({
    page,
  }) => {
    await abrir(page, 'resultado');
    const main = page.getByRole('main');
    await expect(main).toContainText('$5.000,00');
    await expect(main).toContainText('$2.000,00');
    await expect(main).toContainText('$3.000,00');
    // $300 de fijos, $1.700 de variables y $5.000 de ventas: 300 × 5.000 / 3.300.
    await expect(page.getByRole('region', { name: 'Fijos y variables' })).toContainText('$454,55');
    await expect(page.getByText(/margen/i)).toHaveCount(0);
  });
});

test('en el celular, lo que se dejó de cobrar se lee entero', async ({ page }, info) => {
  test.skip(info.project.name !== 'celular', 'Es el ancho del celular');
  await abrir(page, 'caja');
  const bloque = page.getByRole('region', { name: 'Lo que se dejó de cobrar' });
  await expect(bloque).toContainText('Precio bajado $500,00: Promo');
  const cortados = await bloque.evaluate((b) =>
    [...b.querySelectorAll<HTMLElement>('li *')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.textContent),
  );
  expect(cortados).toEqual([]);
});

test('balance: sin gastos cargados no lo calcula', async ({ page }) => {
  await page.goto('/admin/reportes/resultado?desde=2018-03-01&hasta=2018-03-31');
  await expect(
    page.getByText('Sin gastos cargados en el período: el balance no se calcula.'),
  ).toBeVisible();
});

test('un período sin ventas lo dice', async ({ page }) => {
  await page.goto('/admin/reportes/ventas?desde=2017-01-01&hasta=2017-01-31');
  await expect(page.getByText('No hay ventas en este período.')).toBeVisible();
});

test('los reportes que se juntaron llevan a su apartado con el mismo período', async ({ page }) => {
  for (const [vieja, nueva] of [
    ['ganancia', /\/admin\/reportes\/productos\?desde=2018-04-01&hasta=2018-04-30$/],
    ['categorias', /\/admin\/reportes\/productos\?.*vista=categorias/],
    ['tipos', /\/admin\/reportes\/cobros\?desde=2018-04-01/],
    ['gastos-por-periodo', /\/admin\/reportes\/gastos\?desde=2018-04-01/],
  ] as const) {
    await page.goto(`/admin/reportes/${vieja}?${DE_ABRIL}`);
    await expect(page).toHaveURL(nueva);
  }
});

test('el período se cambia desde la píldora, con 3 meses y año', async ({ page }) => {
  await page.goto('/admin/reportes/cobros');
  const grupo = page.getByRole('group', { name: 'Período' });
  await expect(grupo.getByRole('button')).toHaveText(['Hoy', 'Semana', 'Mes', '3 meses', 'Año']);
  const anio = grupo.getByRole('button', { name: 'Año' });
  await anio.click();
  await expect(page).toHaveURL(/desde=\d{4}-01-01/);
  await expect(anio).toHaveAttribute('aria-pressed', 'true');
});

test('guarda capturas de los seis apartados', async ({ page }, info) => {
  for (const ruta of ['ventas', 'cobros', 'productos', 'gastos', 'caja', 'resultado']) {
    await abrir(page, ruta);
    await page.evaluate(() => document.fonts.ready);
    // El gráfico se dibuja recién después de cargar la página: la captura espera a que esté. El
    // Balance de un solo mes no tiene gráfico: espera a fijos y variables.
    const listo =
      ruta === 'resultado'
        ? page.getByRole('region', { name: 'Fijos y variables' })
        : page.locator('figure svg').first();
    await expect(listo).toBeVisible();
    // La entrada de la pantalla se anima: la captura espera a que termine (sin las que no terminan).
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished),
      ),
    );
    await page.screenshot({
      path: `e2e/capturas/reportes-${ruta}-${info.project.name}.png`,
      fullPage: true,
    });
  }
});

for (const rol of ['caja', 'invitado'] as const) {
  test.describe(`con la sesión de ${rol}`, () => {
    test.use({ storageState: SESIONES[rol] });

    test('no entra a reportes', async ({ page }) => {
      await page.goto('/admin/reportes/cobros');
      await expect(page).toHaveURL(/\/admin$/);
    });
  });
}
