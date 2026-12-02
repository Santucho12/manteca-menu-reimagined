export type Visitas = Record<string, string>;

/** Anota la dirección completa (con sus filtros) de la última vez que se vio cada pantalla. */
export function anotarVisita(visitas: Visitas, ruta: string, busqueda: string): Visitas {
  return { ...visitas, [ruta]: `${ruta}${busqueda}` };
}

/** A dónde lleva un "Volver": a la lista como se la dejó, o al enlace de siempre si no se la vio. */
export function urlParaVolver(visitas: Visitas, href: string): string {
  return visitas[href] ?? href;
}
