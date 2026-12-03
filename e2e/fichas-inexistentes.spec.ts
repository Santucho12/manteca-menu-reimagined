import { test } from '@playwright/test';
import { SESIONES, esperarNoEncontrado } from './ayudas';

test.use({ storageState: SESIONES.admin });

// Una dirección que no es un id (un enlace mal copiado, «nueva» en vez de «nuevo») dice que la
// página no existe, en lugar de un error del servidor (pedido 213).
const FICHAS = [
  '/admin/caja/cierres',
  '/admin/compras',
  '/admin/costos/productos',
  '/admin/gastos',
  '/admin/gastos/compra',
  '/admin/gastos/fijos',
  '/admin/materia-prima',
  '/admin/menu/categorias',
  '/admin/menu/productos',
  '/admin/proveedores',
  '/admin/ventas',
  '/admin/ventas/canales',
];

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'computadora', 'La dirección no depende del tamaño');
});

for (const ficha of FICHAS) {
  test(`${ficha}/no-es-un-id dice que no existe`, async ({ page }) => {
    await page.goto(`${ficha}/no-es-un-id`);
    await esperarNoEncontrado(page);
  });
}
