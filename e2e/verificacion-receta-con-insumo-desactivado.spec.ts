// Verificacion funcional, Costos, lente 6 (reversa y propagacion): ver
// docs/verificacion-panel.md, hallazgo #9. Sacar el .skip para verificar el fix.
import { expect, test } from '@playwright/test';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { SiembraDeCostos, sembrarUnidades } from '../tests/costos-de-prueba';
import { esperarHidratacion, SESIONES } from './ayudas';

test.use({ storageState: SESIONES.admin });

const siembra = new SiembraDeCostos();
test.afterAll(() => siembra.borrar());

test('#9 · una receta con un insumo desactivado lo muestra marcado y se puede volver a guardar', async ({
  page,
}) => {
  const { categoria, producto } = await siembra.menu();
  const insumo = await siembra.insumo(1_000);
  // Las dos formas con su medida: la receta es una sola, la general que se siembra abajo.
  await sembrarUnidades(categoria, 0, 1);
  await sembrarUnidades(categoria, 1, 12);
  const secreto = clienteSecretoDePruebas();
  const { data: receta } = await secreto
    .from('recetas')
    .insert({ local_id: categoria.localId, producto_id: producto.id })
    .select('id')
    .single();
  await secreto.from('renglones_de_receta').insert({
    local_id: categoria.localId,
    receta_id: receta!.id,
    insumo_id: insumo.id,
    cantidad: 35,
  });
  await clienteSecretoDePruebas().from('insumos').update({ activo: false }).eq('id', insumo.id);
  await page.goto(`/admin/costos/productos/${producto.id}`);
  const formulario = page.getByRole('main').locator('form').first();
  const elegido = formulario.getByLabel('Insumo 1', { exact: true });
  await esperarHidratacion(elegido);
  await expect(elegido).toHaveValue(insumo.id);
  await expect(
    formulario.getByText('Desactivado en Materia prima: la receta lo sigue usando.'),
  ).toBeVisible();
  await formulario.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByText(/Guardamos la receta\./)).toBeVisible();
});
