export type Vuelta = { href: string; texto: string };

const AL_PANEL: Vuelta = { href: '/admin', texto: 'Volver al panel' };
const AL_MENU: Vuelta = { href: '/', texto: 'Ver el menú' };

/** Adónde lleva la página de «no existe»: quien estaba en el panel vuelve al panel. */
export const vueltaDesde = (ruta: string): Vuelta =>
  ruta === '/admin' || ruta.startsWith('/admin/') ? AL_PANEL : AL_MENU;
