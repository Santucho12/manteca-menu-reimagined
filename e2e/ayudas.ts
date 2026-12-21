import { expect, type Browser, type Locator, type Page } from '@playwright/test';

/** Sesiones que guarda e2e/sesiones.setup.ts, una por rol. Git no las sigue: tienen tokens. */
export const SESIONES = {
  admin: 'e2e/.sesiones/admin.json',
  caja: 'e2e/.sesiones/caja.json',
  encargado: 'e2e/.sesiones/encargado.json',
  invitado: 'e2e/.sesiones/invitado.json',
} as const;

/** El color de fondo calculado de un elemento, tal como lo pinta el navegador. */
export function colorDeFondo(elemento: Locator): Promise<string> {
  return elemento.evaluate((nodo) => getComputedStyle(nodo).backgroundColor);
}

/**
 * Lo que no existe o no le corresponde a quien entra. No se mira el codigo HTTP: con loading.tsx
 * la respuesta sale antes de que la pagina decida, y arranca siempre en 200.
 */
export async function esperarNoEncontrado(page: Page): Promise<void> {
  await expect(
    page.getByRole('heading', { level: 1, name: 'No encontramos esta página' }),
  ).toBeVisible();
}

/**
 * Espera a que React tome el control del elemento. Lo que se elige antes se pierde al hidratar la
 * página, y la prueba toca más rápido que una persona.
 */
export async function esperarHidratacion(elemento: Locator): Promise<void> {
  await expect
    .poll(() => elemento.evaluate((n) => Object.keys(n).some((k) => k.startsWith('__reactFiber'))))
    .toBe(true);
}

/** Espera que termine de entrar lo que rodea al texto: el contenido de cada pantalla arranca invisible. */
export async function esperarQueEntre(page: Page, texto: string): Promise<void> {
  const entrada = page
    .getByText(texto, { exact: true })
    .first()
    .locator('xpath=ancestor::div[contains(@style,"opacity")][1]');
  await expect(entrada).toHaveCSS('opacity', '1');
}

/** Una tarjeta del mes de Inicio: el bloque más grande con un solo monto, sin contar envoltorios. */
export function tarjetaDelMes(page: Page, etiqueta: string): Locator {
  return page
    .getByRole('term')
    .filter({ hasText: etiqueta })
    .locator('xpath=ancestor::div[count(.//dd)=1][last()]');
}

/** Espera que termine de entrar todo lo animado de la pantalla, que arranca invisible. */
export async function esperarQueEntreTodo(page: Page): Promise<void> {
  const animados = page.locator('main div[style*="opacity"]');
  await expect
    .poll(() =>
      animados.evaluateAll(
        (divs) => divs.length > 0 && divs.every((d) => getComputedStyle(d).opacity === '1'),
      ),
    )
    .toBe(true);
}

/** El aviso de la pantalla. Dentro de main: Next.js suma afuera un anunciador con el mismo rol. */
export function aviso(page: Page): Locator {
  return page.getByRole('main').getByRole('alert');
}

/**
 * Otra persona, en otra ventana y sin sesion. La sesion vacia va a mano: un contexto nuevo
 * hereda la de `test.use`, y la persona entraria ya como el rol de la prueba.
 */
export async function abrirSinSesion(browser: Browser): Promise<Page> {
  const contexto = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  return contexto.newPage();
}

export async function ingresarComo(page: Page, email: string, contrasena: string): Promise<void> {
  await page.goto('/admin/ingresar');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(contrasena);
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

// En el celular el numero de pendientes va antes del nombre ("3Gastos").
const deSeccion = (nombre: string) => ({ name: new RegExp(`^(\\d+ ?)?${nombre}`) });

/**
 * El enlace de una seccion del panel. En el celular abajo van solo cuatro: si no esta, abre
 * "Mas" y lo busca ahi.
 */
export async function enlaceDeSeccion(page: Page, nombre: string): Promise<Locator> {
  const enlace = page
    .getByRole('navigation', { name: 'Panel' })
    .getByRole('link', deSeccion(nombre));
  if (await enlace.isVisible()) return enlace;
  // Anclado: en Inicio, «Ver todos (N más)» también dice «más».
  await page.getByRole('button', { name: /^(\d+ )?Más$/ }).click();
  return page
    .getByRole('navigation', { name: 'Más secciones' })
    .getByRole('link', deSeccion(nombre));
}

export async function abrirSeccion(page: Page, nombre: string): Promise<void> {
  await (await enlaceDeSeccion(page, nombre)).click();
}

type FinDelCierre = { facturado?: Record<string, string>; comentario?: string };

/**
 * Termina el cierre en su pantalla, donde va todo a la vista: lo facturado de los tipos de venta
 * que se piden (los demás quedan en 0, como arrancan), el comentario y guardar.
 */
export async function terminarCierre(page: Page, fin: FinDelCierre = {}): Promise<void> {
  for (const [nombre, monto] of Object.entries(fin.facturado ?? {})) {
    await page.getByLabel(`Facturado en ${nombre}`).fill(monto);
  }
  if (fin.comentario) await page.getByLabel('Comentario (opcional)').fill(fin.comentario);
  await page.getByRole('button', { name: /^Guardar (cierre|cambios)$/ }).click();
}

/** La pregunta que sale al cerrar la noche de hoy antes de su hora (pedido 240). */
export const preguntaAntesDeHora = (page: Page) =>
  page.getByRole('alertdialog', { name: /^Todavía no/ });

/** Abre Vender y espera a que React tome las categorías. */
export async function abrirVender(page: Page): Promise<void> {
  await page.goto('/admin/vender');
  await esperarHidratacion(
    page.getByRole('navigation', { name: 'Categorías' }).getByRole('button').first(),
  );
}

/** El botón de una forma de venta de un producto: dice la forma y el precio («Docena $18.000»). */
export function formaDelProducto(page: Page, producto: string, forma: string): Locator {
  return page
    .getByRole('region', { name: 'Productos' })
    .getByRole('listitem')
    .filter({ hasText: producto })
    .getByRole('button', { name: new RegExp(`^${forma}`) });
}

/** La cuenta del cliente: al costado del catálogo en la computadora, debajo en el celular. */
export const cuenta = (page: Page): Locator =>
  page.getByRole('complementary', { name: 'La cuenta' });

export const ventanaDeCobro = (page: Page): Locator => page.getByRole('dialog', { name: 'Cobrar' });

/** Un medio de «Cómo paga». Con dos medios, el segundo es el último que se llama así. */
export const medioDePago = (page: Page, medio: string): Locator =>
  ventanaDeCobro(page)
    .getByRole('group', { name: 'Cómo paga' })
    .getByRole('button', { name: medio, exact: true });

/** Cobrar abre su ventana: el tipo de venta, cómo paga y «Confirmar cobro». */
export async function irAlCobro(page: Page): Promise<void> {
  await cuenta(page).getByRole('button', { name: 'Cobrar', exact: true }).click();
  await expect(ventanaDeCobro(page)).toBeVisible();
}

/** Cierra la ventana de cobro: la cuenta queda como estaba. */
export async function volverALosProductos(page: Page): Promise<void> {
  await ventanaDeCobro(page).getByRole('button', { name: 'Cerrar' }).click();
  await expect(ventanaDeCobro(page)).toHaveCount(0);
}

/** Elige en un desplegable del panel, que no es un select del navegador (pedido 183). */
export async function elegirEnLaLista(campo: Locator, opcion: string): Promise<void> {
  await campo.click();
  await campo.page().getByRole('option', { name: opcion, exact: true }).click();
}

/**
 * Las opciones en pastilla esconden su radio (sr-only, recortado a cero): Playwright no lo puede
 * tocar. Se toca la pastilla que lo contiene, como una persona, y se comprueba que quedó elegida.
 */
export async function elegirOpcion(page: Page, nombre: string): Promise<void> {
  const opcion = page.getByRole('radio', { name: nombre });
  await page.locator('label').filter({ has: opcion }).click();
  await expect(opcion).toBeChecked();
}

/**
 * Las filas de una tabla del panel, por su nombre: desde 1024 px son filas de una tabla y más
 * angosto, tarjetas de una lista con el mismo nombre (pedido 206). Si su bloque esconde filas
 * detrás de «Ver N más» (pedidos 171 y 176), las abre antes de buscar. Sin filas, la tabla no
 * se muestra y no se encuentra ninguna.
 */
export async function filasDeLaTabla(page: Page, etiqueta: string): Promise<Locator> {
  const enTabla = (page.viewportSize()?.width ?? 0) >= 1024;
  const tabla = page.getByRole(enTabla ? 'table' : 'list', { name: etiqueta, exact: true });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const bloque = page.getByRole('region').filter({ has: tabla }).last();
  const verMas = bloque.getByRole('button', { name: /^Ver \d+ más$/ });
  if (await verMas.isVisible()) {
    await esperarHidratacion(verMas);
    await verMas.click();
    await expect(bloque.getByRole('button', { name: 'Ver menos' })).toBeVisible();
  }
  return enTabla ? tabla.getByRole('rowgroup').getByRole('row') : tabla.getByRole('listitem');
}

/** Las filas de Próximos pagos, en el botón que esté elegido (de entrada, Por vencer). */
export function filasDeProximos(page: Page): Promise<Locator> {
  return filasDeLaTabla(page, 'Próximos pagos');
}
