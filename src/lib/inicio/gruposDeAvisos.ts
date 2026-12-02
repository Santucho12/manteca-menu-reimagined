import type { Aviso } from './avisos';
import { seccionDelAviso } from './colorDelAviso';

export type GrupoDeAvisos = { clave: string; titulo: string; avisos: Aviso[] };

// Los módulos de "Para atender", con el nombre y el orden del menú lateral (pedido 134).
const TITULOS: [string, string][] = [
  ['ventas', 'Ventas'],
  ['caja', 'Caja'],
  ['gastos', 'Gastos'],
  ['costos', 'Costos'],
  ['proveedores', 'Proveedores'],
  ['materia-prima', 'Materia prima'],
  ['menu', 'Menú'],
  ['usuarios', 'Usuarios'],
  ['otro', 'Otros'],
];

/** Los avisos juntos por la sección a la que llevan; los grupos vacíos no aparecen. */
export function gruposDeAvisos(avisos: Aviso[]): GrupoDeAvisos[] {
  return TITULOS.map(([clave, titulo]) => ({
    clave,
    titulo,
    avisos: avisos.filter((a) => seccionDelAviso(a) === clave),
  })).filter((grupo) => grupo.avisos.length > 0);
}

export type PestanaDeAvisos = { clave: string; titulo: string; cantidad: number };

/**
 * Las pestañas de la ventana: todos los módulos, también los que hoy no tienen nada, así se ve
 * que están al día (pedido 134). Otros, solo si tiene algo.
 */
export function pestanasDeAvisos(avisos: Aviso[]): PestanaDeAvisos[] {
  return TITULOS.map(([clave, titulo]) => ({
    clave,
    titulo,
    cantidad: avisos.filter((a) => seccionDelAviso(a) === clave).length,
  })).filter((p) => p.clave !== 'otro' || p.cantidad > 0);
}
