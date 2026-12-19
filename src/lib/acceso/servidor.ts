import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { z } from 'zod';
import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import { crearClienteDelServidor } from '../supabase/servidor';
import { contarPendientes, perfilPropio } from '../usuarios/consultas';
import { MENSAJES } from '../usuarios/errores';
import {
  destinoDe,
  estadoDeAcceso,
  puedeEntrar,
  type EstadoDeAcceso,
  type Pagina,
  type PerfilDeAcceso,
} from './estados';
import { diaEnArgentina } from '../fechas';
import { numerosDeMateriaPrima } from '../inicio/avisosDeMateriaPrima';
import { numerosDeMenu } from '../inicio/avisosDeMenu';
import { numeroDeRecetas } from '../inicio/avisosDeRecetas';
import { numeroDeProveedores } from '../inicio/avisosDeProveedores';
import { avisosDeCaja } from '../inicio/avisosDeCaja';
import { numeroDeCaja } from '../inicio/cierresParaAvisar';
import {
  ayerSinCierre,
  cierresConDiferencia,
  gastosSinClasificar,
  casosDelCatalogo,
  pagosDelInicio,
} from '../inicio/consultas';
import { numeroDeGastos } from '../inicio/pagos';
import { avisosNuevosDeVentas } from '../inicio/lecturasDeVentas';
import { ventasParaAvisar } from '../inicio/ventasParaAvisar';
import { enlacesDelMarco, type EnlaceDelMarco, type PendientesDelMarco } from './marco';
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

/** Cuantos esperan un rol en el local de quien pide, leido una vez por pedido. */
export const pendientesActuales = cache((cliente: Cliente) => contarPendientes(cliente));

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

/** Lo que muestra el marco del panel: el nombre y los enlaces, con lo que hay para atender. */
export async function datosDelMarco({ cliente, perfil, estado }: Acceso): Promise<{
  nombre: string;
  enlaces: EnlaceDelMarco[];
}> {
  const pendientes = puedeEntrar(estado, 'encargado')
    ? await pendientesDelLocal(cliente, puedeEntrar(estado, 'admin'))
    : SIN_PENDIENTES;
  return { nombre: perfil.nombre, enlaces: enlacesDelMarco(estado, pendientes) };
}

const SIN_PENDIENTES: PendientesDelMarco = {
  usuarios: 0,
  caja: 0,
  gastos: 0,
  ventas: 0,
  costos: 0,
  menu: 0,
  'materia-prima': 0,
  proveedores: 0,
};

// Lo mismo que suman los avisos de Ventas de hoy (pedido 104).
async function ventasPendientes(cliente: Cliente, hoy: string): Promise<number> {
  const [ventas, nuevos] = await Promise.all([
    ventasParaAvisar(cliente, hoy),
    avisosNuevosDeVentas(cliente, hoy),
  ]);
  const { preciosBajados, fueraDeLoNormal } = nuevos;
  const deHoy = ventas.descuentosGrandes + ventas.editadasHoy;
  return deHoy + preciosBajados.length + fueraDeLoNormal.ventas.length;
}

// Lo de Costos, Materia prima, Proveedores y Menu (pedidos 120, 121 y 125).
async function pendientesDelCatalogo(cliente: Cliente, hoy: string, conMargenes: boolean) {
  const casos = await casosDelCatalogo(cliente, hoy, conMargenes);
  const delMenu = numerosDeMenu(casos.menu);
  const deMateria = numerosDeMateriaPrima(casos.materiaPrima);
  return {
    costos: casos.debajoDelMinimo + delMenu.costos + numeroDeRecetas(casos.recetas),
    menu: delMenu.menu,
    'materia-prima': deMateria['materia-prima'],
    // Los pedidos atrasados vienen con Materia prima; lo demas es de Proveedores.
    proveedores: deMateria.proveedores + numeroDeProveedores(casos.proveedores),
  };
}

// Lo sin clasificar y los pagos vencidos o de la semana: lo que «Para atender» cuenta en Gastos.
async function pendientesDeGastos(cliente: Cliente, hoy: string): Promise<number> {
  const [sinClasificar, pagos] = await Promise.all([
    gastosSinClasificar(cliente),
    pagosDelInicio(cliente, hoy),
  ]);
  return numeroDeGastos(sinClasificar.cantidad, pagos);
}

// Las tres cosas que Inicio avisa de la caja y suman en su numero.
async function pendientesDeCaja(cliente: Cliente, hoy: string): Promise<number> {
  const [diferencias, deCaja, ayer] = await Promise.all([
    cierresConDiferencia(cliente, hoy),
    avisosDeCaja(cliente, hoy),
    ayerSinCierre(cliente, hoy),
  ]);
  return numeroDeCaja(diferencias, deCaja.datos.fondoDistinto, ayer);
}

// Los mismos casos que los avisos de Inicio, para que la sidebar y el Inicio digan lo mismo. Al
// encargado no le suman los recargos ni quienes esperan un rol, que la base no le muestra.
async function pendientesDelLocal(
  cliente: Cliente,
  conMargenes: boolean,
): Promise<PendientesDelMarco> {
  const hoy = diaEnArgentina(new Date());
  const [usuarios, caja, gastos, ventas, catalogo] = await Promise.all([
    pendientesActuales(cliente),
    pendientesDeCaja(cliente, hoy),
    pendientesDeGastos(cliente, hoy),
    ventasPendientes(cliente, hoy),
    pendientesDelCatalogo(cliente, hoy, conMargenes),
  ]);
  return { usuarios, caja, gastos, ventas, ...catalogo };
}
