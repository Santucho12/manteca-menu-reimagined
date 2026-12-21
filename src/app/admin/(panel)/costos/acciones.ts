'use server';

import { z } from 'zod';
import { ejecutarAccion } from '@/lib/acceso/servidor';
import {
  esquemaMargenes,
  esquemaPackagingDeCategoria,
  esquemaPreparacion,
  esquemaReceta,
} from '@/lib/costos/esquemas';
import { cambiarEstadoDePreparacion, guardarPreparacion } from '@/lib/costos/preparaciones';
import {
  guardarPackagingDeCategoria,
  guardarMargenes,
  guardarReceta,
  usarLaRecetaDelProducto,
} from '@/lib/costos/escritura';

export async function guardarRecetaDesdeElPanel(datos: unknown) {
  return ejecutarAccion('encargado', esquemaReceta, datos, ({ cliente }, receta) =>
    guardarReceta(cliente, receta),
  );
}

export async function guardarPackagingDesdeElPanel(datos: unknown) {
  return ejecutarAccion('admin', esquemaPackagingDeCategoria, datos, ({ cliente }, packaging) =>
    guardarPackagingDeCategoria(cliente, packaging),
  );
}

export async function guardarMargenesDesdeElPanel(datos: unknown) {
  return ejecutarAccion('admin', esquemaMargenes, datos, ({ cliente }, margenes) =>
    guardarMargenes(cliente, margenes),
  );
}

export async function usarLaRecetaDelProductoDesdeElPanel(datos: unknown) {
  const esquema = z.object({ productoId: z.uuid(), presentacionId: z.uuid() });
  return ejecutarAccion(
    'encargado',
    esquema,
    datos,
    ({ cliente }, { productoId, presentacionId }) =>
      usarLaRecetaDelProducto(cliente, productoId, presentacionId),
  );
}

export async function cambiarEstadoDePreparacionDesdeElPanel(datos: unknown) {
  const esquema = z.object({ id: z.uuid(), activo: z.boolean() });
  return ejecutarAccion('encargado', esquema, datos, ({ cliente }, { id, activo }) =>
    cambiarEstadoDePreparacion(cliente, id, activo),
  );
}

export async function guardarPreparacionDesdeElPanel(datos: unknown) {
  return ejecutarAccion('encargado', esquemaPreparacion, datos, ({ cliente }, preparacion) =>
    guardarPreparacion(cliente, preparacion),
  );
}
