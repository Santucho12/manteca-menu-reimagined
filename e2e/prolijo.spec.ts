import { expect, test, type Locator, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { SiembraDeCompras } from '../tests/compras-de-prueba';
import {
  borrarCategoriasConSusGastos,
  sembrarCategoriaDeGasto,
  sembrarGasto,
} from '../tests/gastos-de-prueba';
import { esperarHidratacion, SESIONES } from './ayudas';

// Todo el sistema prolijo en la computadora y en el celular (pedido 206).
test.use({ storageState: SESIONES.admin });

const enElCelular = (nombre: string) =>
  test.skip(nombre !== 'celular', 'Estas medidas son las del celular');

const anchoDe = async (elemento: Locator) => (await elemento.boundingBox())?.width ?? 0;

/**
 * Los textos de las filas de una lista que no se leen enteros: puntos suspensivos o tapados por su
 * caja. En el celular el nombre baja de renglón en lugar de cortarse (skill estetica-panel).
 */
function textosCortados(page: Page): Promise<string[]> {
  return page.getByRole('main').evaluate((main) =>
    [...main.querySelectorAll<HTMLElement>('li *')]
      .filter((e) => !e.closest('button, select, [role="combobox"], .sr-only'))
      // El texto puede estar adentro de un enlace: cuenta el de todo el elemento.
      .filter((e) => e.textContent!.trim())
      .filter((e) => getComputedStyle(e).overflowX !== 'visible')
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.textContent!.trim()),
  );
}

for (const ruta of [
  '/admin/proveedores',
  '/admin/menu',
  '/admin/ventas/canales',
  '/admin/auditoria',
]) {
  test(`en el celular, las filas de ${ruta} se leen enteras`, async ({ page }, info) => {
    enElCelular(info.project.name);
    await page.goto(ruta);
    await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible();
    expect(await textosCortados(page)).toEqual([]);
  });
}

test('en el celular, los botones de Turno abierto van debajo de su título', async ({
  page,
}, info) => {
  enElCelular(info.project.name);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/admin/caja/control');
  const titulo = page.getByRole('heading', { name: 'Turno abierto' });
  await expect(titulo).toBeVisible();
  // Un renglón de 18 px con su interlineado: dos renglones pasarían de 40.
  expect((await titulo.boundingBox())!.height).toBeLessThan(36);
  const nota = (await page.getByText('Retiros, ingresos y gastos de la caja').boundingBox())!;
  const retiro = (await page.getByRole('button', { name: 'Retiro', exact: true }).boundingBox())!;
  expect(retiro.y).toBeGreaterThanOrEqual(nota.y + nota.height);
});

test('en el celular, los botones de una categoría del menú van debajo de su nombre', async ({
  page,
}, info) => {
  enElCelular(info.project.name);
  await page.goto('/admin/menu');
  // El primer bloque con encabezado es la primera categoría: los números de arriba no llevan.
  const encabezado = page.getByRole('main').locator('section > header').first();
  await expect(encabezado).toBeVisible();
  const nota = encabezado.locator('p').first();
  expect(await anchoDe(nota)).toBeGreaterThan((await anchoDe(encabezado)) * 0.6);
});

test('en el celular, el mes de Compras del mes va debajo de su título', async ({ page }, info) => {
  enElCelular(info.project.name);
  await page.goto('/admin/compras');
  const encabezado = page.getByRole('region', { name: 'Compras del mes' }).locator('header');
  await expect(encabezado).toBeVisible();
  const nota = encabezado.locator('p').first();
  expect(await anchoDe(nota)).toBeGreaterThan((await anchoDe(encabezado)) * 0.6);
});

test('sin botones arriba, la ayuda va al lado del título', async ({ page }, info) => {
  enElCelular(info.project.name);
  await page.goto('/admin/ventas/canales');
  const titulo = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
  const ayuda = page.getByRole('button', { name: 'Cómo funciona esta pantalla' });
  const caja = (await ayuda.boundingBox())!;
  expect(caja.y).toBeLessThan(titulo.y + titulo.height);
});

test('en el celular, la píldora del período no deja una rayita colgando', async ({
  page,
}, info) => {
  enElCelular(info.project.name);
  await page.goto('/admin/ventas');
  // Personalizado baja de renglón: la rayita que lo separa de Hoy, Semana y Mes quedaría sola.
  const rayita = page
    .getByRole('group', { name: 'Período' })
    .locator('xpath=following-sibling::span[1]');
  await expect(rayita).toHaveCount(1);
  await expect(rayita).toBeHidden();
});

test('el texto de un interruptor que baja de renglón va a la izquierda', async ({ page }, info) => {
  enElCelular(info.project.name);
  await page.goto('/admin/menu/categorias/nueva');
  const interruptor = page.getByRole('switch', { name: 'Mismo precio para todos los productos' });
  await expect(interruptor).toBeVisible();
  // Un botón centra su texto: en dos renglones quedaba en el medio, lejos de su llave.
  expect(await interruptor.evaluate((n) => getComputedStyle(n).textAlign)).toMatch(
    /^(left|start)$/,
  );
});

/**
 * Cuánto se distingue el fondo de un campo del de su recuadro, como se ven sobre blanco: la mayor
 * diferencia de un canal (0 a 255). Gris sobre gris da 3 o menos y el campo no se ve.
 */
function diferenciaConSuRecuadro(campo: Locator, recuadro: string): Promise<number> {
  return campo.evaluate((n, selector) => {
    // El navegador lo pinta sobre blanco en un lienzo: entiende cualquier forma del color (oklab).
    const sobreBlanco = (color: string) => {
      const lienzo = document.createElement('canvas').getContext('2d')!;
      lienzo.fillStyle = '#fff';
      lienzo.fillRect(0, 0, 1, 1);
      lienzo.fillStyle = color;
      lienzo.fillRect(0, 0, 1, 1);
      return [...lienzo.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const campo = sobreBlanco(getComputedStyle(n).backgroundColor);
    const caja = sobreBlanco(getComputedStyle(n.closest(selector)!).backgroundColor);
    return Math.max(...campo.map((c, i) => Math.abs(c - caja[i]!)));
  }, recuadro);
}

test('en Ajustes de caja, cada campo se distingue de su recuadro', async ({ page }) => {
  await page.goto('/admin/caja/control');
  await page.getByRole('button', { name: 'Ajustes de caja' }).click();
  const campo = page.getByRole('dialog').getByLabel('Tolerancia');
  await expect(campo).toBeVisible();
  // Gris sobre gris, el campo parecía un texto suelto.
  expect(await diferenciaConSuRecuadro(campo, 'section')).toBeGreaterThanOrEqual(5);
});

test('en el celular, Para atender deja leer su título y cada aviso', async ({ page }, info) => {
  enElCelular(info.project.name);
  await page.goto('/admin');
  const verTodos = page.getByRole('button', { name: /Ver todos/ });
  test.skip(!(await verTodos.isVisible()), 'Con cuatro avisos o menos no hay ventana');
  await esperarHidratacion(verTodos);
  await verTodos.click();
  const ventana = page.getByRole('dialog');
  // Los botones de arriba lo apretaban: quedaba una palabra por renglón.
  const titulo = ventana.getByRole('heading', { name: /Para atender/ });
  expect((await titulo.boundingBox())!.height).toBeLessThan(45);
  const aviso = ventana.getByRole('listitem').first().getByRole('link');
  const texto = aviso.locator('xpath=./span[2]');
  expect((await texto.boundingBox())!.width).toBeGreaterThan(
    (await aviso.boundingBox())!.width / 2,
  );
});

test('en una lista desplegable, la tilde de lo elegido no tapa el texto', async ({ page }) => {
  await page.goto('/admin/usuarios');
  const filtro = page.getByRole('combobox').first();
  await esperarHidratacion(filtro);
  await filtro.click();
  const elegida = page.getByRole('option', { selected: true });
  await expect(elegida).toBeVisible();
  const [tilde, texto] = await elegida.evaluate((n) =>
    // El texto es el último hijo de la opción; la tilde va en su propio lugar, a la izquierda.
    [n.querySelector('svg')!, n.querySelector(':scope > span:last-child')!].map((e) => {
      const r = e.getBoundingClientRect();
      return { izquierda: r.left, derecha: r.right };
    }),
  );
  expect(tilde!.derecha).toBeLessThanOrEqual(texto!.izquierda);
});

test('en un producto del menú, cada precio se distingue de su recuadro', async ({ page }) => {
  await page.goto('/admin/menu');
  const editar = page.getByRole('main').locator('a[href*="/admin/menu/productos/"]').first();
  await page.goto((await editar.getAttribute('href'))!);
  const precio = page.getByLabel(/^Precio de /).first();
  await expect(precio).toBeVisible();
  // Gris sobre gris, el campo del precio parecía vacío y sin borde.
  expect(await diferenciaConSuRecuadro(precio, 'div.rounded-2xl')).toBeGreaterThanOrEqual(5);
});

test('en el celular, la descripción de un producto se lee entera', async ({ page }, info) => {
  enElCelular(info.project.name);
  await page.goto('/admin/menu');
  const editar = page.getByRole('main').locator('a[href*="/admin/menu/productos/"]').first();
  await page.goto((await editar.getAttribute('href'))!);
  const descripcion = page.getByLabel('Descripción');
  await expect(descripcion).toBeVisible();
  // Con tres renglones fijos, el cuarto quedaba cortado por la mitad.
  const sobra = await descripcion.evaluate((n) => n.scrollHeight - n.clientHeight);
  expect(sobra).toBeLessThanOrEqual(1);
});

test.describe('con una forma de compra de un proveedor', () => {
  const compras = new SiembraDeCompras();
  test.afterAll(async () => {
    await compras.borrar();
  });

  test('en el celular, quién vende cada forma se lee entero', async ({ page }, info) => {
    enElCelular(info.project.name);
    const proveedor = await compras.proveedor();
    const forma = await compras.forma(proveedor.id);
    await page.goto(`/admin/materia-prima/${forma.insumoId}`);
    const lista = page.getByRole('list', { name: 'Formas de compra' });
    await expect(lista).toBeVisible();
    // El proveedor, su precio y el botón de pedir no pasan del borde de su tarjeta.
    const fuera = await lista.evaluate((ul) => {
      const borde = ul.closest('section')!.getBoundingClientRect().right;
      return [...ul.querySelectorAll<HTMLElement>('*')]
        .filter((e) => e.getBoundingClientRect().right > borde + 1)
        .map((e) => e.textContent!.trim() || e.tagName);
    });
    expect(fuera).toEqual([]);
  });
});

test('en el celular, Vender deja ver el total de la cuenta sin bajar hasta el final', async ({
  page,
}, info) => {
  enElCelular(info.project.name);
  await page.goto('/admin/vender');
  const precio = page.getByRole('main').getByRole('button', { name: /\$/ }).first();
  await esperarHidratacion(precio);
  await precio.click();
  // La cuenta va debajo de todos los productos: la barra de abajo muestra el total y lleva a ella.
  const verLaCuenta = page.getByRole('button', { name: /^Ver la cuenta/ });
  await expect(verLaCuenta).toBeInViewport();
  await verLaCuenta.click();
  await expect(page.getByRole('button', { name: /^Cobrar/ })).toBeInViewport();
});

test.describe('con la sesión de caja', () => {
  test.use({ storageState: SESIONES.caja });

  test('sin ventas recientes, la lista no habla de fechas ni filtros que no tiene', async ({
    page,
  }) => {
    await page.goto('/admin/ventas');
    await expect(page.getByRole('heading', { name: 'Recién cobradas' })).toBeVisible();
    const vacia = page.getByText('No hay ventas', { exact: true });
    test.skip(!(await vacia.isVisible()), 'Hubo ventas en los últimos 30 minutos');
    await expect(
      page.getByText('No se cobró ninguna venta en los últimos 30 minutos.'),
    ).toBeVisible();
    await expect(page.getByText(/otras fechas|algún filtro/)).toHaveCount(0);
  });
});

test.describe('con gastos de varias categorías en el mes', () => {
  const categorias: string[] = [];
  test.beforeAll(async ({}, info) => {
    if (info.project.name !== 'computadora') return;
    for (let i = 1; i <= 5; i++) {
      const categoria = await sembrarCategoriaDeGasto();
      categorias.push(categoria.id);
      const fecha = diaEnArgentina(new Date());
      await sembrarGasto({ categoriaId: categoria.id, fecha, montoCentavos: i * 100000 });
    }
  });
  test.afterAll(async () => {
    await borrarCategoriasConSusGastos(categorias);
  });

  test('en la computadora, el gráfico de la semana llena su tarjeta', async ({ page }, info) => {
    test.skip(info.project.name !== 'computadora', 'Va al lado de la torta solo en la computadora');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/admin');
    const tarjeta = page.getByRole('region', { name: 'Esta semana vs la anterior' });
    const grafico = tarjeta.getByRole('figure', { name: 'Ventas por día' });
    await expect(grafico).toBeVisible();
    // La tarjeta se estira al alto de la torta de al lado: el gráfico crece con ella, sin hueco.
    const abajo = (l: Locator) => l.evaluate((n) => n.getBoundingClientRect().bottom);
    expect((await abajo(tarjeta)) - (await abajo(grafico))).toBeLessThan(60);
  });
});

// La tarjeta de número con su etiqueta (Cobrado, Ticket promedio, Anuladas).
const tarjetaDeNumero = (page: Page, etiqueta: string) =>
  page.getByText(etiqueta, { exact: true }).first().locator('xpath=ancestor::section[1]');

test('en la tablet, la tercera tarjeta de números ocupa toda su fila', async ({ page }, info) => {
  test.skip(info.project.name !== 'computadora', 'El ancho lo fija la prueba');
  // Santiago, 2026-12-01 (pedido 206): sola en su fila dejaba media fila vacía.
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/admin/ventas');
  const primera = tarjetaDeNumero(page, 'Cobrado');
  const tercera = tarjetaDeNumero(page, 'Anuladas');
  await expect(tercera).toBeVisible();
  expect(await anchoDe(tercera)).toBeGreaterThan((await anchoDe(primera)) * 1.8);
});

test('en la tablet, la columna del costado que queda sola ocupa toda su fila', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'computadora', 'El ancho lo fija la prueba');
  // Como la tercera tarjeta de números (pedido 206): Contacto quedaba en media fila.
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/admin/proveedores');
  const ficha = page.getByRole('main').locator('a[href^="/admin/proveedores/"]').nth(2);
  await page.goto((await ficha.getAttribute('href'))!);
  const contacto = page.getByRole('region', { name: 'Contacto' });
  const principal = page.getByRole('region', { name: 'Qué le comprás' });
  await expect(contacto).toBeVisible();
  expect(await anchoDe(contacto)).toBeGreaterThan((await anchoDe(principal)) * 0.95);
  // Primera y antes de una de fila entera: la tarjeta del perfil en Mi cuenta.
  await page.goto('/admin/cuenta');
  const perfil = page.getByText('Rol', { exact: true }).locator('xpath=ancestor::section[1]');
  const contrasena = page.getByRole('region', { name: 'Cambiar la contraseña' });
  await expect(perfil).toBeVisible();
  expect(await anchoDe(perfil)).toBeGreaterThan((await anchoDe(contrasena)) * 0.95);
});

test('en el celular, las tarjetas de números son compactas', async ({ page }, info) => {
  enElCelular(info.project.name);
  // Santiago, 2026-12-01 (pedido 206): tres tarjetas llenaban casi una pantalla.
  await page.goto('/admin/ventas');
  const cobrado = tarjetaDeNumero(page, 'Cobrado');
  await expect(cobrado).toBeVisible();
  expect((await cobrado.boundingBox())!.height).toBeLessThan(140);
});

test('una lista vacía no dibuja una tarjeta adentro de su tarjeta', async ({ page }) => {
  // Un día sin ventas: la lista muestra su aviso de vacía.
  await page.goto('/admin/ventas?desde=2001-01-01&hasta=2001-01-01');
  const aviso = page.getByText('No hay ventas', { exact: true });
  await expect(aviso).toBeVisible();
  const sombra = await aviso
    .locator('xpath=../..')
    .evaluate((caja) => getComputedStyle(caja).boxShadow);
  expect(sombra).toBe('none');
});
