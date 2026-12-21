import { expect, test, type Page } from '@playwright/test';
import type { VentaDelMostrador } from '../src/lib/vender/esquemas';
import { guardarVentaDelMostrador } from '../src/lib/vender/escritura';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { sembrarUnidades } from '../tests/costos-de-prueba';
import {
  sembrarCategoria,
  sembrarProducto,
  type CategoriaSembrada,
  type ProductoSembrado,
} from '../tests/menu-de-prueba';
import { borrarVentas, sembrarCanal, ventaDe } from '../tests/ventas-de-prueba';
import { cambiarElMenu } from '../tests/ventas-para-editar';
import { SESIONES, cuenta, esperarHidratacion } from './ayudas';
import { clienteDe } from './cliente-de';

// Puntos 8 y 18 de la revisión general (Santiago, 2026-12-21, pedido 239): corregir el medio de una
// venta la volvía a cobrar al precio de hoy y sacaba lo que ya no estaba en el menú.
test.use({ storageState: SESIONES.encargado });

let facturas: CategoriaSembrada;
let cafes: CategoriaSembrada;
let cafe: ProductoSembrado;
let ventas: string[] = [];
let canales: string[] = [];

// Facturas surtidas: Docena $18.000. Café: $3.000.
test.beforeEach(async () => {
  facturas = await sembrarCategoria({ presentaciones: ['Docena'], compartidos: [1_800_000] });
  await sembrarUnidades(facturas, 0, 12);
  await sembrarProducto(facturas, { precios: [null] });
  cafes = await sembrarCategoria({ presentaciones: ['Mediano'], compartidos: [300_000] });
  cafe = await sembrarProducto(cafes, { precios: [null] });
});

test.afterEach(async () => {
  await borrarVentas(ventas, { canales, categoriasDelMenu: [facturas.id, cafes.id] });
  ventas = [];
  canales = [];
});

type Resto = Partial<VentaDelMostrador> & { docena?: { precioEspecial: number } };

/** Una docena surtida y un café, cobrados en efectivo. */
async function vender(totalCentavos: number, { docena = undefined, ...resto }: Resto = {}) {
  const guardada = await guardarVentaDelMostrador(await clienteDe('caja'), {
    clave: crypto.randomUUID(),
    renglones: [
      {
        surtida: true,
        productoId: `surtidas:${facturas.id}`,
        presentacionId: facturas.presentaciones[0]!.id,
        cantidad: 1,
        precioCentavos: 1_800_000,
        ...docena,
      },
      {
        productoId: cafe.id,
        presentacionId: cafes.presentaciones[0]!.id,
        cantidad: 1,
        precioCentavos: 300_000,
      },
    ],
    pagos: [{ medio: 'efectivo', montoCentavos: totalCentavos }],
    ...resto,
  });
  if (!guardada.ok) throw new Error(guardada.mensaje);
  ventas.push(guardada.datos.id);
  return guardada.datos.id;
}

const ventana = (page: Page) => page.getByRole('dialog', { name: 'Guardar los cambios' });

async function abrirElEditor(page: Page, venta: string) {
  await page.goto(`/admin/ventas/${venta}/editar`);
  const boton = cuenta(page).getByRole('button', { name: 'Revisar y guardar' });
  await esperarHidratacion(boton);
  return boton;
}

/** Cambia el medio a débito, escribe el motivo y guarda. */
async function pasarADebito(page: Page) {
  await ventana(page)
    .getByRole('group', { name: 'Cómo paga' })
    .getByRole('button', { name: 'Tarjeta de débito', exact: true })
    .click();
  await ventana(page).getByLabel('Motivo del cambio').fill('Se cobró con débito');
  await ventana(page).getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Venta editada')).toBeVisible();
}

test('corregir el medio no cambia lo cobrado ni saca lo que ya no se vende', async ({ page }) => {
  const venta = await vender(2_100_000);
  await cambiarElMenu(facturas.presentaciones[0]!.id, 2_400_000);
  await clienteSecretoDePruebas().from('productos').update({ activo: false }).eq('id', cafe.id);
  const boton = await abrirElEditor(page, venta);
  await expect(cuenta(page).getByRole('listitem')).toHaveCount(2);
  await expect(cuenta(page)).toContainText(cafe.nombre);
  await expect(cuenta(page)).toContainText('$21.000,00');
  await boton.click();
  await pasarADebito(page);
  const guardada = await ventaDe(venta);
  expect(guardada.total_centavos).toBe(2_100_000);
  expect(guardada.renglones).toHaveLength(2);
  expect(guardada.pagos).toMatchObject([{ medio: 'debito', monto_centavos: 2_100_000 }]);
});

test('el precio a mano vuelve con su motivo y se guarda igual', async ({ page }) => {
  const venta = await vender(1_800_000, {
    docena: { precioEspecial: 1_500_000 },
    motivoPrecio: 'Promo de la semana',
  });
  const boton = await abrirElEditor(page, venta);
  await expect(cuenta(page)).toContainText('A mano $15.000,00');
  await boton.click();
  await expect(ventana(page).getByLabel('Motivo del precio cambiado')).toHaveValue(
    'Promo de la semana',
  );
  await pasarADebito(page);
  expect(await ventaDe(venta)).toMatchObject({
    total_centavos: 1_800_000,
    motivo_precio: 'Promo de la semana',
  });
});

test('un tipo de venta desactivado sigue elegido, y se dice que lo está', async ({ page }) => {
  const canal = await sembrarCanal();
  canales.push(canal.id);
  const venta = await vender(2_100_000, { canalId: canal.id });
  await clienteSecretoDePruebas()
    .from('canales_de_venta')
    .update({ activo: false })
    .eq('id', canal.id);
  await (await abrirElEditor(page, venta)).click();
  await expect(
    ventana(page).getByRole('button', { name: `${canal.nombre} (desactivado)` }),
  ).toHaveAttribute('aria-pressed', 'true');
  await pasarADebito(page);
  expect((await ventaDe(venta)).canal_id).toBe(canal.id);
});

test('guarda capturas de la edición', async ({ page }, info) => {
  const venta = await vender(2_100_000);
  const boton = await abrirElEditor(page, venta);
  await page.evaluate(() => document.fonts.ready);
  const captura = (nombre: string) => `e2e/capturas/editar-venta${nombre}-${info.project.name}.png`;
  await page.screenshot({ path: captura(''), fullPage: true });
  await boton.click();
  await expect(ventana(page)).toBeVisible();
  await page.screenshot({ path: captura('-cobro') });
});
