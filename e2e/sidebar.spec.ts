import { expect, test, type Page } from '@playwright/test';
import { SESIONES, abrirSeccion } from './ayudas';

// El numero de pendientes puede ir antes o despues del nombre ("3 Gastos", "Gastos 3").
const enLista = (nombres: string[]) => nombres.map((n) => new RegExp(`^(\\d+ ?)?${n}`));
const panel = (page: Page) => page.getByRole('navigation', { name: 'Panel' });

test.describe('con la sesion del admin', () => {
  test.use({ storageState: SESIONES.admin });

  test('la marca y el hero de Gastos, con la seccion marcada', async ({ page }) => {
    await page.goto('/admin/gastos/nuevo');
    await expect(page.getByRole('img', { name: 'Manteca' }).locator('visible=true')).toHaveCount(1);
    const gastos = panel(page).getByRole('link', { name: /^(\d+ ?)?Gastos/ });
    await expect(gastos).toHaveAttribute('aria-current', 'page');
    await page.goto('/admin/gastos');
    await expect(page.getByRole('heading', { level: 1, name: 'Gastos' })).toBeVisible();
    await expect(
      page.getByText('Lo que pagaste, lo que viene y lo que se carga solo.'),
    ).toBeVisible();
  });

  // Las secciones, un 5% más chicas que el resto de la barra (Santiago, 2026-12-03, pedido 215).
  test('la lista de secciones va un 5% más chica', async ({ page }, info) => {
    test.skip(info.project.name !== 'computadora', 'La barra lateral es de la computadora');
    await page.goto('/admin');
    // La barra entera va a 0,99; adentro de la lista, cada parte a 0,95 de eso.
    for (const parte of await panel(page).locator('> *').all()) {
      expect(await parte.evaluate((n) => getComputedStyle(n).zoom)).toBe('0.95');
    }
  });

  test('el panel usa el azul de marca sobre el fondo de FiestaCobra', async ({ page }, info) => {
    await page.goto('/admin');
    const tema = await page.evaluate(() => {
      const raiz = getComputedStyle(document.documentElement);
      return {
        principal: raiz.getPropertyValue('--color-primary').trim(),
        letraSobrePrincipal: raiz.getPropertyValue('--color-primary-foreground').trim(),
        fondo: raiz.getPropertyValue('--color-background').trim(),
      };
    });
    expect(tema).toEqual({
      principal: '#121b2b',
      // El CSS compilado acorta el blanco a #fff; en desarrollo puede quedar #ffffff.
      letraSobrePrincipal: expect.stringMatching(/^#fff(fff)?$/),
      fondo: '#f9fafb',
    });
    // La barra de abajo del celular marca la activa con el color principal.
    if (info.project.name !== 'computadora') return;
    // En la lateral va en el color del texto, con la rayita azul al costado.
    const inicio = panel(page).getByRole('link', { name: /^Inicio/ });
    await expect(inicio).toHaveCSS('color', 'rgb(18, 27, 43)');
  });

  test('Proveedores, Materia prima, Costos, Reportes, Auditoría y Mi cuenta abren desde la navegación', async ({
    page,
  }) => {
    const secciones: [string, string][] = [
      ['Proveedores', '/admin/proveedores'],
      ['Materia prima', '/admin/materia-prima'],
      ['Costos', '/admin/costos'],
      ['Reportes', '/admin/reportes'],
      ['Auditoría', '/admin/auditoria'],
      ['Mi cuenta', '/admin/cuenta'],
    ];
    for (const [nombre, ruta] of secciones) {
      await page.goto('/admin');
      await abrirSeccion(page, nombre);
      await expect(page).toHaveURL(new RegExp(`${ruta}$`));
      await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
      await expect(page.getByText('Próximamente')).toHaveCount(0);
    }
  });

  // Desde el 2026-11-20 la barra se desplaza (Santiago, pedido 102): en una pantalla baja se llega
  // al ultimo enlace bajando la lista.
  test('en una pantalla baja la lista se desplaza hasta el ultimo enlace', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'computadora', 'solo en la computadora');
    await page.setViewportSize({ width: 1366, height: 520 });
    await page.goto('/admin');
    const lista = panel(page).locator('> div').first();
    await expect(lista).toHaveCSS('overflow-y', 'auto');
    const ultimo = lista.getByRole('link').last();
    await ultimo.scrollIntoViewIfNeeded();
    // La barra va con zoom 0,99 (BarraLateral): las medidas caen en fracciones de píxel y el
    // último enlace entra al 99 %, a menos de medio píxel del borde.
    await expect(ultimo).toBeInViewport({ ratio: 0.98 });
  });

  test('en la computadora, Usuarios dice cuantos esperan un rol', async ({ page }, info) => {
    test.skip(info.project.name !== 'computadora', 'solo en la computadora');
    // Las cuentas de prueba siempre dejan alguna pendiente: el invitado espera un rol.
    await page.goto('/admin');
    // El número va antes del nombre, sobre el ícono («2Usuarios»).
    const usuarios = panel(page).getByRole('link', { name: /^(\d+ ?)?Usuarios/ });
    await expect(usuarios).toContainText(/\d+/);
  });
});

test.describe('con la sesion de caja', () => {
  test.use({ storageState: SESIONES.caja });

  const marcada = (page: Page) => panel(page).locator('[aria-current="page"]');

  // Vender y Cargar cierre son botones de Ventas y de Cierres, como en el admin (pedido 236).
  test('ve Ventas, Cierres y Mi cuenta', async ({ page }) => {
    await page.goto('/admin/caja/mis-cierres');
    await expect(panel(page).getByRole('link')).toHaveText(
      enLista(['Ventas', 'Cierres', 'Mi cuenta']),
    );
    await expect(marcada(page)).toHaveText('Cierres');
  });

  test('entra a Vender desde Ventas, que queda marcada', async ({ page }) => {
    await page.goto('/admin');
    await abrirSeccion(page, 'Ventas');
    await page.getByRole('main').getByRole('link', { name: 'Vender', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/vender$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Vender' })).toBeVisible();
    await expect(marcada(page)).toHaveText('Ventas');
  });

  test('entra a Cargar cierre desde Cierres, que queda marcada', async ({ page }) => {
    await page.goto('/admin');
    await abrirSeccion(page, 'Cierres');
    await page.getByRole('main').getByRole('link', { name: 'Cargar cierre', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/caja$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Cargar cierre' })).toBeVisible();
    await expect(marcada(page)).toHaveText('Cierres');
  });
});

test('guarda capturas del panel nuevo', async ({ browser }, info) => {
  const pagina = await (
    await browser.newContext({ ...info.project.use, storageState: SESIONES.admin })
  ).newPage();
  for (const ruta of ['', '/gastos', '/caja/control']) {
    await pagina.goto(`/admin${ruta}`);
    await pagina.evaluate(() => document.fonts.ready);
    const nombre = ruta.replaceAll('/', '-') || '-inicio';
    await pagina.screenshot({
      path: `e2e/capturas/panel${nombre}-${info.project.name}.png`,
      fullPage: true,
    });
  }
});
