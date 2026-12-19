import { expect, test, type Locator, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { sumarDias } from '../src/lib/reportes/periodos';
import {
  borrarCategoriasConSusGastos,
  sembrarCategoriaDeGasto,
  sembrarRecurrente,
} from '../tests/gastos-de-prueba';
import { SESIONES, filasDeProximos } from './ayudas';

// Todo el sistema 100 % responsive (pedido 218): lo que el recorrido encontró en el celular.
test.use({ storageState: SESIONES.admin });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'celular', 'Estas medidas son las del celular');
});

const ANGOSTO = { width: 360, height: 780 };

/** Las palabras que quedan partidas en dos renglones: una mitad arriba y la otra abajo. */
function palabrasPartidas(zona: Locator): Promise<string[]> {
  return zona.evaluateAll((nodos) => {
    const partidas: string[] = [];
    for (const nodo of nodos) {
      const caminante = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT);
      for (let texto = caminante.nextNode(); texto; texto = caminante.nextNode()) {
        for (const palabra of (texto.textContent ?? '').matchAll(/\S+/g)) {
          const rango = document.createRange();
          rango.setStart(texto, palabra.index);
          rango.setEnd(texto, palabra.index + palabra[0].length);
          const renglones = new Set([...rango.getClientRects()].map((r) => Math.round(r.top)));
          if (renglones.size > 1) partidas.push(palabra[0]);
        }
      }
    }
    return partidas;
  });
}

const caja = async (elemento: Locator) => (await elemento.boundingBox())!;
const seEncima = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('las tarjetas del mes de Inicio no parten una palabra en dos', async ({ page }) => {
  await page.setViewportSize(ANGOSTO);
  await page.goto('/admin');
  const valores = page.getByRole('main').getByRole('definition');
  await expect(valores.first()).toBeVisible();
  expect(await palabrasPartidas(valores)).toEqual([]);
});

test('en Usuarios, la etiqueta del estado no le saca lugar al email', async ({ page }) => {
  await page.setViewportSize(ANGOSTO);
  await page.goto('/admin/usuarios');
  // Las de prueba, que siempre están: el email de 60 letras de una cuenta que dejó otra prueba
  // no entra en 360 px con ningún diseño y se parte a propósito.
  const emails = page.getByRole('main').getByText(/^prueba\.[a-z]+@manteca\.test$/);
  await expect(emails.first()).toBeVisible();
  expect(await palabrasPartidas(emails)).toEqual([]);
});

test('en Auditoría, el texto de un movimiento usa el ancho de la tarjeta', async ({ page }) => {
  await page.setViewportSize(ANGOSTO);
  await page.goto('/admin/auditoria');
  const detalle = page.getByRole('link', { name: 'Ver detalle' });
  await expect(detalle.first()).toBeVisible();
  const tarjeta = page.getByRole('main').getByRole('listitem').filter({ has: detalle }).first();
  // La fecha y «Ver detalle» bajan debajo del texto en lugar de quitarle una columna.
  const proporcion = await tarjeta.evaluate((li) => {
    const texto = li.children[1]!.getBoundingClientRect().width;
    return texto / li.getBoundingClientRect().width;
  });
  expect(proporcion).toBeGreaterThan(0.7);
});

test.describe('con un fijo en Próximos pagos', () => {
  let categoria = '';
  let nombre = '';
  test.beforeEach(async () => {
    const sembrada = await sembrarCategoriaDeGasto();
    categoria = sembrada.id;
    nombre = sembrada.nombre;
    const vencimiento = sumarDias(diaEnArgentina(new Date()), 3);
    await sembrarRecurrente({
      categoria: sembrada.nombre,
      primerVencimiento: vencimiento,
      montoCentavos: 390_000_000,
    });
  });
  test.afterEach(async () => {
    await borrarCategoriasConSusGastos([categoria]);
  });

  test('una fila deja el nombre a lo ancho y el monto no tapa su etiqueta', async ({ page }) => {
    await page.setViewportSize(ANGOSTO);
    await page.goto('/admin/gastos');
    const fila = (await filasDeProximos(page)).filter({ hasText: nombre });
    const monto = fila.getByText('$3.900.000,00');
    const etiqueta = fila.getByText('Todos los meses', { exact: true });
    await expect(etiqueta).toBeVisible();
    expect(seEncima(await caja(monto), await caja(etiqueta))).toBe(false);
    const titulo = fila.getByRole('paragraph').first();
    expect((await caja(titulo)).width).toBeGreaterThan((await caja(fila)).width * 0.6);
  });
});

/** Lo que se toca con el dedo mide al menos 44 px de alto, como en la tablet (pedido 210). */
const PARA_EL_DEDO: [string, (page: Page) => Locator][] = [
  ['/admin/auditoria', (p) => p.getByRole('button', { name: 'Hoy', exact: true })],
  [
    '/admin/ventas?desde=2026-11-01&hasta=2026-11-05',
    (p) => p.getByRole('button', { name: /^Desde/ }),
  ],
  ['/admin/ventas', (p) => p.getByRole('combobox', { name: 'Medio de pago' })],
  ['/admin/gastos', (p) => p.getByRole('searchbox', { name: 'Buscar un gasto' })],
  [
    '/admin/gastos/nuevo',
    (p) => p.getByRole('main').getByRole('link', { name: 'Gastos', exact: true }),
  ],
  [
    '/admin/vender',
    (p) => p.getByRole('navigation', { name: 'Categorías' }).getByRole('button').first(),
  ],
  ['/admin/caja', (p) => p.getByRole('button', { name: 'Agregar ingreso' })],
  ['/admin/ventas/canales', (p) => p.getByRole('button', { name: /^Mover / }).first()],
  ['/admin/proveedores', (p) => p.getByRole('link', { name: /^WhatsApp a / }).first()],
  ['/admin/usuarios', (p) => p.getByRole('combobox', { name: 'Estado' })],
];

for (const [ruta, pieza] of PARA_EL_DEDO) {
  test(`en ${ruta}, lo que se toca mide 44 px`, async ({ page }) => {
    await page.goto(ruta);
    const elemento = pieza(page);
    await expect(elemento).toBeVisible();
    expect(await elemento.evaluate((n) => (n as HTMLElement).offsetHeight)).toBeGreaterThanOrEqual(
      44,
    );
  });
}

test('el tacho de un aviso de Inicio se toca sin errarle', async ({ page }) => {
  await page.goto('/admin');
  const tacho = page.getByRole('button', { name: /^Eliminar el aviso/ }).first();
  test.skip(!(await tacho.isVisible()), 'Sin avisos no hay tacho');
  const medida = await tacho.evaluate((n) => [
    (n as HTMLElement).offsetWidth,
    (n as HTMLElement).offsetHeight,
  ]);
  expect(Math.min(...medida)).toBeGreaterThanOrEqual(44);
});

test('Ver más de una lista se toca sin errarle', async ({ page }) => {
  await page.goto('/admin/gastos');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const verMas = page.getByRole('button', { name: /^Ver \d+ más$/ }).first();
  test.skip(!(await verMas.isVisible()), 'Con pocas filas no hay Ver más');
  expect(await verMas.evaluate((n) => (n as HTMLElement).offsetHeight)).toBeGreaterThanOrEqual(44);
});
