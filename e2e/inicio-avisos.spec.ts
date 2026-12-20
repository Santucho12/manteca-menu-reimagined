import { expect, test, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import { sumarDias } from '../src/lib/reportes/periodos';
import { sembrarVentaCompleta } from '../tests/apartados-de-prueba';
import { borrarGastos, sembrarPorPagar } from '../tests/gastos-de-prueba';
import { borrarVentas, productoParaVender } from '../tests/ventas-de-prueba';
import { SESIONES, esperarHidratacion, filasDeProximos } from './ayudas';

test.use({ storageState: SESIONES.admin });

const HOY = diaEnArgentina(new Date());
let porPagar: string[] = [];
let ventas: string[] = [];
let categoriasDelMenu: string[] = [];
test.afterEach(async () => {
  await borrarGastos({ porPagar });
  await borrarVentas(ventas, { categoriasDelMenu });
  porPagar = [];
  ventas = [];
  categoriasDelMenu = [];
});

/** Con más de 4 avisos, el que se busca puede quedar en Ver todos. */
async function verTodosLosAvisos(page: Page) {
  const verTodos = page.getByRole('button', { name: /Ver todos/ });
  if (!(await verTodos.isVisible())) return;
  await esperarHidratacion(verTodos);
  await verTodos.click();
}

test('el aviso de pagos cuenta lo vencido y lleva a Gastos', async ({ page }) => {
  const descripcion = 'Luz vencida de la prueba';
  porPagar.push((await sembrarPorPagar({ vencimiento: sumarDias(HOY, -1), descripcion })).id);
  await page.goto('/admin');
  await verTodosLosAvisos(page);
  await page.getByRole('link', { name: /pagos? vencidos?/ }).click();
  await expect(page).toHaveURL(/\/admin\/gastos/);
  // Próximos pagos es una tabla con «Ver N más» (pedidos 171 y 206).
  await expect((await filasDeProximos(page)).filter({ hasText: descripcion })).toBeVisible();
});

// Parte de las ventas de hoy y no de todas las de la historia (pedido 234): se ve igual que antes.
test('el aviso de lo cobrado por debajo del menú dice qué fue y lleva a la venta', async ({
  page,
}) => {
  const producto = await productoParaVender();
  categoriasDelMenu.push(producto.categoriaId);
  const venta = await sembrarVentaCompleta({
    fecha: HOY,
    motivoPrecio: 'Último del día',
    renglones: [{ producto, cantidad: 1, precioCentavos: 60_000, precioCambiado: true }],
  });
  ventas.push(venta);
  await page.goto('/admin');
  await verTodosLosAvisos(page);
  await expect(
    page.getByText(`${producto.texto}: $600,00 en vez de $1.000,00 (Último del día)`),
  ).toBeVisible();
  await page.getByRole('link', { name: /por debajo del precio del menú/ }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/ventas/${venta}`));
});
