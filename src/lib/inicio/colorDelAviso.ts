/**
 * El color de un aviso de Para atender: todos en rojo, porque son cosas por atender (Santiago,
 * 2026-11-21). La sección a la que lleva solo decide el ícono.
 */
export type ColorDelAviso = { nombre: string; fondo: string; texto: string; borde: string };

// Escritas enteras para que Tailwind las encuentre.
const ROJO = { fondo: 'bg-rose-50', texto: 'text-rose-600', borde: 'border-rose-200' };
const SECCIONES = [
  'caja',
  'gastos',
  'ventas',
  'usuarios',
  'costos',
  'menu',
  'materia-prima',
  'proveedores',
];

/** La seccion de un aviso: la suya o, si no dice, la de la pantalla a la que lleva. */
export const seccionDelAviso = (aviso: { enlace: string; seccion?: string }): string =>
  aviso.seccion ?? colorDelAviso(aviso.enlace).nombre;

export function colorDelAviso(enlace: string): ColorDelAviso {
  const seccion = enlace.split('?')[0]!.split('/')[2] ?? '';
  return { nombre: SECCIONES.includes(seccion) ? seccion : 'otro', ...ROJO };
}
