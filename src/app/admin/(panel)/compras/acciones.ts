'use server';

import { z } from 'zod';
import { ejecutarAccion } from '@/lib/acceso/servidor';
import { anularCompra, cargarCompras, editarLoQueVino } from '@/lib/compras/escritura';
import { esquemaAnularCompra, esquemaCompras, esquemaLoQueVino } from '@/lib/compras/esquemas';

/** Una compra por proveedor, todas o ninguna (pedido 199): cada una trae su clave. */
export async function cargarComprasDesdeElPanel(datos: unknown) {
  return ejecutarAccion('encargado', esquemaCompras, datos, ({ cliente }, compras) =>
    cargarCompras(cliente, compras),
  );
}

/** Editar lo que vino (pedido 190): la clave hace que el doble envío no duplique. */
export async function editarLoQueVinoDesdeElPanel(datos: unknown) {
  const esquema = esquemaLoQueVino.extend({ clave: z.uuid() });
  return ejecutarAccion('encargado', esquema, datos, ({ cliente }, { clave, ...edicion }) =>
    editarLoQueVino(cliente, edicion, clave),
  );
}

/** Anular una compra: se anula con su gasto o su por pagar y, si ya se pagó, el pago. */
export async function anularCompraDesdeElPanel(datos: unknown) {
  return ejecutarAccion('encargado', esquemaAnularCompra, datos, ({ cliente }, { id, motivo }) =>
    anularCompra(cliente, id, motivo, false),
  );
}
