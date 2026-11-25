'use server';

import { z } from 'zod';
import { ejecutarAccion } from '@/lib/acceso/servidor';
import { esquemaAgregado, esquemaMargenes, esquemaReceta } from '@/lib/costos/esquemas';
import {
  guardarAgregado,
  guardarMargenes,
  guardarReceta,
  usarLaRecetaDelProducto,
} from '@/lib/costos/escritura';

export async function guardarRecetaDesdeElPanel(datos: unknown) {
  return ejecutarAccion('admin', esquemaReceta, datos, ({ cliente }, receta) =>
    guardarReceta(cliente, receta),
  );
}

export async function guardarAgregadoDesdeElPanel(datos: unknown) {
  const esquema = esquemaAgregado.extend({ presentacionId: z.uuid() });
  return ejecutarAccion('admin', esquema, datos, ({ cliente }, { presentacionId, ...agregado }) =>
    guardarAgregado(cliente, presentacionId, agregado),
  );
}

export async function guardarMargenesDesdeElPanel(datos: unknown) {
  return ejecutarAccion('admin', esquemaMargenes, datos, ({ cliente }, margenes) =>
    guardarMargenes(cliente, margenes),
  );
}

export async function usarLaRecetaDelProductoDesdeElPanel(datos: unknown) {
  const esquema = z.object({ productoId: z.uuid(), presentacionId: z.uuid() });
  return ejecutarAccion('admin', esquema, datos, ({ cliente }, { productoId, presentacionId }) =>
    usarLaRecetaDelProducto(cliente, productoId, presentacionId),
  );
}
