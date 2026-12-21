import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { MENSAJES_DEL_MOSTRADOR } from '../src/lib/vender/escritura';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { borrarFilas } from '../tests/limpieza';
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
  esperarHidratacion,
  formaDelProducto,
  irAlCobro,
  medioDePago,
  ventanaDeCobro,
} from './ayudas';

// Puntos 2 y 15 de la revisión general (Santiago, 2026-12-21, pedido 239): una venta sin conexión
// que la base rechazaba frenaba a las de atrás, y no se podía corregir ni descartar.
test.use({ storageState: SESIONES.caja });

let categoria: CategoriaSembrada;
let cafe: ProductoSembrado;
let torta: ProductoSembrado;

test.beforeEach(async () => {
  categoria = await sembrarCategoria({ presentaciones: ['Chico', 'Grande'] });
  cafe = await sembrarProducto(categoria, { precios: [100_000, null], nombre: 'Café del equipo' });
  torta = await sembrarProducto(categoria, { precios: [null, 500_000], nombre: 'Torta fría' });
});

const ventas = () => idsDeVentasDeLasFormas(categoria.presentaciones.map((p) => p.id));

test.afterEach(async ({ context }) => {
  await context.setOffline(false);
  await borrarVentas(await ventas(), { categoriasDelMenu: [categoria.id] });
});

const enLaCola = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('ventas-sin-mandar') ?? '[]') as { clave: string }[],
  );

const elegirLaCategoria = (page: Page) =>
  page
    .getByRole('navigation', { name: 'Categorías' })
    .getByRole('button', { name: categoria.nombre })
    .click();

async function cobrar(page: Page, producto: string, forma: string) {
  await elegirLaCategoria(page);
  await formaDelProducto(page, producto, forma).click();
  await irAlCobro(page);
  await medioDePago(page, 'Efectivo').click();
  await ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' }).click();
  await expect(ventanaDeCobro(page)).toBeHidden();
}

/** Dos ventas cobradas sin internet; mientras tanto, el café cambió de precio en el menú. */
async function rechazada(page: Page) {
  await abrirVender(page);
  await page.context().setOffline(true);
  await cobrar(page, cafe.nombre, 'Chico');
  await cobrar(page, torta.nombre, 'Grande');
  await expect(page.getByText('2 ventas sin mandar ($6.000,00)')).toBeVisible();
  await cambiarElMenu(categoria.presentaciones[0]!.id, 150_000);
  await page.context().setOffline(false);
  await expect(page.getByText('1 venta sin mandar ($1.000,00)')).toBeVisible({ timeout: 30_000 });
}

test('la rechazada no frena a la de atrás, se corrige y entra', async ({ page }, info) => {
  await rechazada(page);
  expect((await ventas()).length).toBe(1);
  const tarjeta = page.getByRole('main').getByRole('listitem').filter({ hasText: 'Café' }).first();
  await expect(tarjeta).toContainText('1 × Café del equipo (Chico)');
  await expect(tarjeta).toContainText(MENSAJES_DEL_MOSTRADOR.precio);
  await page.screenshot({ path: `e2e/capturas/sin-mandar-${info.project.name}.png` });
  await tarjeta.getByRole('button', { name: 'Corregir' }).click();
  await expect(page.getByText('Estás corrigiendo una venta de $1.000,00.')).toBeVisible();
  await irAlCobro(page);
  await expect(ventanaDeCobro(page)).toContainText('$1.500,00');
  await ventanaDeCobro(page).getByRole('button', { name: 'Confirmar cobro' }).click();
  await expect.poll(async () => (await ventas()).length).toBe(2);
  const totales = await Promise.all(
    (await ventas()).map(async (id) => Number((await ventaDe(id)).total_centavos)),
  );
  expect(totales.sort((a, b) => a - b)).toEqual([150_000, 500_000]);
  expect(await enLaCola(page)).toEqual([]);
});

test('una rechazada se descarta con motivo y queda anotada', async ({ page }, info) => {
  await rechazada(page);
  const [{ clave }] = (await enLaCola(page)) as [{ clave: string }];
  await page.getByRole('button', { name: 'Descartar' }).click();
  const descartar = page.getByRole('button', { name: 'Descartar la venta' });
  await expect(descartar).toBeDisabled();
  await page.getByLabel('Por qué la descartás').fill('La cobré de nuevo');
  await page.screenshot({ path: `e2e/capturas/descartar-venta-${info.project.name}.png` });
  await descartar.click();
  await expect(page.getByText('sin mandar')).toHaveCount(0);
  const { data } = await clienteSecretoDePruebas()
    .from('auditoria')
    .select('tabla, motivo')
    .eq('registro_id', clave);
  await borrarFilas('auditoria', 'registro_id', [clave]);
  expect(data).toEqual([{ tabla: 'ventas_sin_mandar', motivo: 'La cobré de nuevo' }]);
  expect((await ventas()).length).toBe(1);
});

type Sesion = { cookies: Parameters<ReturnType<Page['context']>['addCookies']>[0] };
const ingresarCon = (page: Page, sesion: string) =>
  page.context().addCookies((JSON.parse(readFileSync(sesion, 'utf8')) as Sesion).cookies);

test('la que cobró otra persona no se manda sola, y se ve al cargar el cierre', async ({
  page,
}, info) => {
  await abrirVender(page);
  await page.context().setOffline(true);
  await cobrar(page, cafe.nombre, 'Chico');
  await page.goto('about:blank');
  await page.context().clearCookies();
  await ingresarCon(page, SESIONES.encargado);
  await page.context().setOffline(false);
  await page.goto('/admin/caja');
  await expect(page.getByText('1 venta sin mandar ($1.000,00)')).toBeVisible();
  await expect(page.getByText('Todavía no cuentan para la caja', { exact: false })).toBeVisible();
  await expect(page.getByText(/^La cobró .+: no se manda sola\.$/)).toBeVisible();
  await page.screenshot({ path: `e2e/capturas/sin-mandar-cierre-${info.project.name}.png` });
  expect((await ventas()).length).toBe(0);
  const mandarla = page.getByRole('button', { name: 'Mandarla a mi nombre' });
  await esperarHidratacion(mandarla);
  await mandarla.click();
  await expect.poll(async () => (await ventas()).length).toBe(1);
  await expect(page.getByText('sin mandar')).toHaveCount(0);
});

test('con la sesión vencida la venta queda en el equipo y entra al volver a ingresar', async ({
  page,
}) => {
  await abrirVender(page);
  await page.context().clearCookies();
  await cobrar(page, cafe.nombre, 'Chico');
  await expect(
    page.getByText('Tu sesión venció: la venta quedó en este equipo.', { exact: false }),
  ).toBeVisible();
  expect((await enLaCola(page)).length).toBe(1);
  await ingresarCon(page, SESIONES.caja);
  await page.goto('/admin/vender');
  await expect.poll(async () => (await ventas()).length, { timeout: 30_000 }).toBe(1);
  await expect(page.getByText('sin mandar')).toHaveCount(0);
});
