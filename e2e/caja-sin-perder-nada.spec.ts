import { expect, test, type Page } from '@playwright/test';
import { diaEnArgentina } from '../src/lib/fechas';
import {
  borrarCierres,
  diaLibre,
  horasDeCierre,
  idsDeCierresDe,
  restaurarHorasDeCierre,
  sembrarCierre,
} from '../tests/cierres-de-prueba';
import { borrarVentas, sembrarVentaConPago } from '../tests/ventas-de-prueba';
import { SESIONES, esperarHidratacion, preguntaAntesDeHora } from './ayudas';

// Revisión general (Santiago, 2026-12-21, pedido 240): lo que la caja perdía o no podía ver.
test.use({ storageState: SESIONES.caja });

const HOY = diaEnArgentina(new Date());
let fechas: string[] = [];
let ventas: string[] = [];
test.afterEach(async () => {
  await restaurarHorasDeCierre();
  await borrarCierres(await idsDeCierresDe(fechas));
  await borrarVentas(ventas);
  [fechas, ventas] = [[], []];
});

const dia = (fecha = diaLibre()) => {
  fechas.push(fecha);
  return fecha;
};
const ventana = (page: Page) => page.getByRole('alertdialog', { name: 'Cierre de caja' });
const efectivo = (page: Page) => page.getByLabel('Efectivo', { exact: true });

test('cambiar de turno no borra lo contado, ni pasando por uno ya cerrado', async ({ page }) => {
  const fecha = dia();
  await sembrarCierre({ fecha, turno: 1 });
  await page.goto(`/admin/caja?fecha=${fecha}&turno=2`);
  await esperarHidratacion(efectivo(page));
  // De noche, el fondo viene del mediodía del mismo día: no hay nada que avisar.
  await expect(page.getByText(/Viene del cierre del/)).toHaveCount(0);
  await efectivo(page).fill('25.000');
  await page.getByLabel('QR').fill('3.000');
  await page.getByLabel('Comentario (opcional)').fill('Todo bien');
  await page.getByText('Mediodía', { exact: true }).click();
  await expect(page.getByText(/El cierre del Mediodía .* ya está cargado/)).toBeVisible();
  await page.getByRole('link', { name: 'Cargar el de la noche' }).click();
  await expect(efectivo(page)).toHaveValue('25.000');
  await expect(page.getByLabel('QR')).toHaveValue('3.000');
  await expect(page.getByLabel('Comentario (opcional)')).toHaveValue('Todo bien');
  await expect(page.getByRole('textbox', { name: 'Queda en caja' })).toHaveValue('25.000');
});

test('cerrar la noche antes de hora pregunta, y con la caja cerrada se ve todo menos Vender', async ({
  page,
}) => {
  dia(HOY);
  await sembrarCierre({ fecha: HOY, turno: 1 });
  await horasDeCierre('00:01', '23:59');
  await page.goto(`/admin/caja?fecha=${HOY}&turno=2`);
  await esperarHidratacion(efectivo(page));
  await page.getByLabel('Fondo inicial').fill('10.000');
  await efectivo(page).fill('10.000');
  await page.getByRole('button', { name: 'Guardar cierre' }).click();
  await expect(preguntaAntesDeHora(page)).toContainText('¿Cerrás la caja de hoy?');
  await preguntaAntesDeHora(page).getByRole('button', { name: 'Volver' }).click();
  await expect(preguntaAntesDeHora(page)).toBeHidden();
  await page.getByRole('button', { name: 'Guardar cierre' }).click();
  await preguntaAntesDeHora(page).getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByRole('region', { name: 'Resultado' })).toBeVisible();
  await expect(ventana(page)).toBeHidden();
  await page.goto('/admin/ventas');
  await expect(page.getByRole('heading', { name: 'Ventas', level: 1 })).toBeVisible();
  await expect(ventana(page)).toBeHidden();
  await page.goto('/admin/vender');
  await expect(ventana(page)).toContainText('La caja de hoy ya cerró');
  await ventana(page).getByRole('link', { name: 'Ver los cierres' }).click();
  await expect(page).toHaveURL(/\/admin\/caja\/mis-cierres/);
  await expect(ventana(page)).toBeHidden();
});

test('la ficha de un cierre no dice que sus ventas están sin cerrar', async ({ page }) => {
  const fecha = dia();
  ventas.push(await sembrarVentaConPago({ fecha, medio: 'efectivo', centavos: 100000 }));
  const { id } = await sembrarCierre({ fecha });
  await page.goto(`/admin/caja/cierres/${id}`);
  await expect(page.getByText('Ventas del turno', { exact: true })).toBeVisible();
  await expect(page.getByText(/sin cerrar todavía/)).toHaveCount(0);
});
