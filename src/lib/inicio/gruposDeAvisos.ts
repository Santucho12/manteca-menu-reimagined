import type { Aviso } from './avisos';
import { colorDelAviso } from './colorDelAviso';

export type GrupoDeAvisos = { clave: string; titulo: string; avisos: Aviso[] };

// El orden en que se muestran las secciones en la ventana de "Para atender".
const TITULOS: [string, string][] = [
  ['caja', 'Caja'],
  ['gastos', 'Gastos'],
  ['ventas', 'Ventas de hoy'],
  ['usuarios', 'Usuarios'],
  ['costos', 'Costos'],
  ['menu', 'Menú'],
  ['materia-prima', 'Materia prima'],
  ['proveedores', 'Proveedores'],
  ['otro', 'Otros'],
];

/** Los avisos juntos por la sección a la que llevan; los grupos vacíos no aparecen. */
export function gruposDeAvisos(avisos: Aviso[]): GrupoDeAvisos[] {
  return TITULOS.map(([clave, titulo]) => ({
    clave,
    titulo,
    avisos: avisos.filter((a) => colorDelAviso(a.enlace).nombre === clave),
  })).filter((grupo) => grupo.avisos.length > 0);
}
