'use server';

import { z } from 'zod';
import { ejecutarAccion } from '@/lib/acceso/servidor';
import {
  anularCompra,
  cambiarPedido,
  compraDesdeGasto,
  pedirCompra,
  recibirCompra,
} from '@/lib/compras/escritura';
import {
  esquemaAnularCompra,
  esquemaCompra,
  esquemaDesdeGasto,
  esquemaPedido,
} from '@/lib/compras/esquemas';

const conClave = { clave: z.uuid() };

export async function recibirCompraDesdeElPanel(datos: unknown) {
  const esquema = esquemaCompra.and(z.object(conClave));
  return ejecutarAccion('admin', esquema, datos, ({ cliente }, { clave, ...compra }) =>
    recibirCompra(cliente, compra, clave),
  );
}

export async function pedirCompraDesdeElPanel(datos: unknown) {
  return ejecutarAccion('admin', esquemaPedido.extend(conClave), datos, ({ cliente }, pedido) =>
    pedirCompra(cliente, pedido, pedido.clave),
  );
}

/** Cambiar un pedido sin recibir (pedido 124). */
export async function cambiarPedidoDesdeElPanel(datos: unknown) {
  const esquema = esquemaPedido.extend({ ...conClave, pedidoId: z.uuid() });
  return ejecutarAccion('admin', esquema, datos, ({ cliente }, { pedidoId, clave, ...pedido }) =>
    cambiarPedido(cliente, pedidoId, pedido, clave),
  );
}

export async function compraDesdeGastoDesdeElPanel(datos: unknown) {
  const esquema = esquemaDesdeGasto.extend(conClave);
  return ejecutarAccion('admin', esquema, datos, ({ cliente }, compra) =>
    compraDesdeGasto(cliente, compra, compra.clave),
  );
}

const anularLaCompra = (datos: unknown, soloElDetalle: boolean) =>
  ejecutarAccion('admin', esquemaAnularCompra, datos, ({ cliente }, { id, motivo }) =>
    anularCompra(cliente, id, motivo, soloElDetalle),
  );

/** «Sacar lo que vino»: la compra se anula y el gasto queda, como Mercadería sin detalle. */
export async function sacarLoQueVinoDesdeElPanel(datos: unknown) {
  return anularLaCompra(datos, true);
}

/** Anular un gasto con lo que vino, o un pedido sin recibir: se anula todo junto. */
export async function anularCompraDesdeElPanel(datos: unknown) {
  return anularLaCompra(datos, false);
}
