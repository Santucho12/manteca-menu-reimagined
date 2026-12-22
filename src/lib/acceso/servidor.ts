import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { z } from 'zod';
import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import { crearClienteDelServidor } from '../supabase/servidor';
import { perfilPropio } from '../usuarios/consultas';
import { MENSAJES } from '../usuarios/errores';
import {
  destinoDe,
  enlacesDelPanel,
  estadoDeAcceso,
  puedeEntrar,
  type EnlaceDelPanel,
  type EstadoDeAcceso,
  type Pagina,
  type PerfilDeAcceso,
} from './estados';
import { diaEnArgentina } from '../fechas';
import { avisosDelLocal } from '../inicio/consultas';
import type { AvisoDelMarco } from './marco';
import { accesoYDatos, accesoYLectura } from './enParalelo';

export type PaginaConSesion = Exclude<Pagina, 'publica'>;
export type Acceso = { cliente: Cliente; perfil: PerfilDeAcceso; estado: EstadoDeAcceso };

// cache: el layout, la pagina y la accion de un mismo pedido comparten un cliente y leen el
// perfil una sola vez.
const clienteActual = cache(() => crearClienteDelServidor());

const accesoActual = cache(async () => {
  const cliente = await clienteActual();
  const perfil = await perfilPropio(cliente);
  return { cliente, perfil, estado: estadoDeAcceso(perfil) };
});

/** Ingreso y registro: quien ya tiene sesion va a su pantalla. */
export async function soloSinSesion(): Promise<void> {
  const destino = destinoDe((await accesoActual()).estado, 'publica');
  if (destino) redirect(destino);
}

/** Cada pagina con sesion: manda a quien no puede verla adonde le corresponde. */
export async function exigirPagina(pagina: PaginaConSesion): Promise<Acceso> {
  const { cliente, perfil, estado } = await accesoActual();
  const destino = destinoDe(estado, pagina);
  if (destino || !perfil) redirect(destino ?? '/admin/ingresar');
  return { cliente, perfil, estado };
}

/** La pagina y sus datos en una sola tanda: sin acceso gana la redireccion, como en exigirPagina. */
export async function exigirPaginaYLeer<T>(
  pagina: PaginaConSesion,
  leer: (cliente: Cliente) => Promise<T>,
): Promise<Acceso & { datos: T }> {
  const cliente = await clienteActual();
  return accesoYDatos(exigirPagina(pagina), () => leer(cliente));
}

/** Como exigirPaginaYLeer, con la lectura en curso: para la pagina que decide segun el rol. */
export async function exigirPaginaConLectura<T>(
  pagina: PaginaConSesion,
  leer: (cliente: Cliente) => Promise<T>,
): Promise<Acceso & { lectura: Promise<T> }> {
  const cliente = await clienteActual();
  return accesoYLectura(exigirPagina(pagina), () => leer(cliente));
}

/** Cada accion con sesion: el acceso, o el mensaje para la persona si no puede. */
export async function exigirAccion(pagina: PaginaConSesion): Promise<Resultado<Acceso>> {
  const { cliente, perfil, estado } = await accesoActual();
  if (!perfil) return fallo(MENSAJES.sesionVencida);
  if (estado === 'desactivado') return fallo(MENSAJES.desactivada);
  if (destinoDe(estado, pagina)) return fallo(MENSAJES.sinPermiso);
  return exito({ cliente, perfil, estado });
}

/** Lo comun de cada accion: el acceso, el mismo esquema del formulario y el panel al dia. */
export async function ejecutarAccion<T, R>(
  pagina: PaginaConSesion,
  esquema: z.ZodType<T>,
  datos: unknown,
  hacer: (acceso: Acceso, validos: T) => Promise<Resultado<R>>,
): Promise<Resultado<R>> {
  const acceso = await exigirAccion(pagina);
  if (!acceso.ok) return acceso;
  const validos = esquema.safeParse(datos);
  if (!validos.success) return fallo(MENSAJES.datosInvalidos);
  const resultado = await hacer(acceso.datos, validos.data);
  revalidatePath('/admin', 'layout');
  return resultado;
}

// Un aviso que no se pudo leer no puede dejar sin pantalla: el menú queda sin números.
const avisosDelMarco = (cliente: Cliente, estado: EstadoDeAcceso): Promise<AvisoDelMarco[]> =>
  avisosDelLocal(cliente, diaEnArgentina(new Date()), puedeEntrar(estado, 'admin'))
    .then((avisos) => avisos.map(({ texto, seccion, cantidad }) => ({ texto, seccion, cantidad })))
    .catch(() => []);

/**
 * Lo que muestra el marco del panel: el nombre, los enlaces y los avisos de los que salen sus
 * números. Los avisos van como promesa: el menú y la pantalla no los esperan (pedido 243).
 */
export function datosDelMarco({ cliente, perfil, estado }: Acceso): {
  nombre: string;
  quien: { id: string; nombre: string };
  enlaces: EnlaceDelPanel[];
  avisos: Promise<AvisoDelMarco[]> | null;
} {
  return {
    nombre: perfil.nombre,
    quien: { id: perfil.id, nombre: perfil.nombre },
    enlaces: enlacesDelPanel(estado),
    avisos: puedeEntrar(estado, 'encargado') ? avisosDelMarco(cliente, estado) : null,
  };
}
