'use server';

import { z } from 'zod';
import { ejecutarAccion } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { cargarNotaDeCredito, esquemaNotaDeCredito } from '@/lib/proveedores/notasDeCredito';
import { exito } from '@/lib/resultado';
import { datosDeLaDeuda, esquemaDeLaDeuda } from '@/lib/proveedores/esquemaDeLaDeuda';
import { pagarDeuda } from '@/lib/proveedores/pagarDeuda';
import { esquemaIdDeProveedor, esquemaProveedor } from '@/lib/proveedores/esquemas';
import { crearProveedorConLoQueLeCompras } from '@/lib/proveedores/alta';
import { cambiarEstadoDeProveedor, editarProveedor } from '@/lib/proveedores/escritura';
import {
  esquemaAltaDeProveedor,
  esquemaPrecioDeUnion,
  esquemaUnionesNuevas,
  unionesElegidas,
} from '@/lib/proveedores/loQueLeCompras';
import { cambiarEstadoDeUnion, crearUniones, editarPrecioDeUnion } from '@/lib/proveedores/uniones';

// Al cargarlo se elige de Materia prima qué se le compra (Santiago, 2026-11-24).
export async function crearProveedorDesdeElPanel(datos: unknown) {
  const esquema = esquemaAltaDeProveedor.extend({ confirmar: z.boolean() });
  return ejecutarAccion('encargado', esquema, datos, ({ cliente }, datos) => {
    const { confirmar, uniones, ...proveedor } = datos;
    const elegidas = unionesElegidas({ uniones });
    return crearProveedorConLoQueLeCompras(cliente, proveedor, elegidas, confirmar);
  });
}

// Editar responde igual que crear: asi el formulario lleva a la ficha en los dos casos.
export async function editarProveedorDesdeElPanel(datos: unknown) {
  const esquema = esquemaProveedor.extend(esquemaIdDeProveedor.shape);
  return ejecutarAccion('encargado', esquema, datos, async ({ cliente }, { id, ...proveedor }) => {
    const resultado = await editarProveedor(cliente, id, proveedor);
    return resultado.ok ? exito({ estado: 'creado' as const, id }) : resultado;
  });
}

export async function cambiarEstadoDesdeElPanel(datos: unknown) {
  const esquema = esquemaIdDeProveedor.extend({ activo: z.boolean() });
  return ejecutarAccion('encargado', esquema, datos, ({ cliente }, { id, activo }) =>
    cambiarEstadoDeProveedor(cliente, id, activo),
  );
}

// Notas de crédito (pedido 220): el esquema es el mismo en la ventana y acá.
export async function cargarNotaDeCreditoDesdeElPanel(datos: unknown) {
  const esquema = esquemaNotaDeCredito(diaEnArgentina(new Date()));
  return ejecutarAccion('encargado', esquema, datos, ({ cliente }, nota) =>
    cargarNotaDeCredito(cliente, nota),
  );
}

// Lo que se le compra a un proveedor (pedido 114): se une desde su ficha.
const conProveedor = z.object({ proveedorId: z.uuid() });
const deUnion = z.object({ id: z.uuid() });

export async function crearUnionesDesdeElPanel(datos: unknown) {
  const esquema = esquemaUnionesNuevas.extend(conProveedor.shape);
  return ejecutarAccion('encargado', esquema, datos, ({ cliente }, { proveedorId, ...uniones }) =>
    crearUniones(cliente, proveedorId, uniones),
  );
}

export async function editarPrecioDeUnionDesdeElPanel(datos: unknown) {
  const esquema = esquemaPrecioDeUnion.extend(deUnion.shape);
  return ejecutarAccion('encargado', esquema, datos, ({ cliente }, { id, ...precio }) =>
    editarPrecioDeUnion(cliente, id, precio),
  );
}

export async function cambiarEstadoDeUnionDesdeElPanel(datos: unknown) {
  const esquema = deUnion.extend({ activo: z.boolean() });
  return ejecutarAccion('encargado', esquema, datos, ({ cliente }, { id, activo }) =>
    cambiarEstadoDeUnion(cliente, id, activo),
  );
}

// Pagar la deuda (pedido 227): varias cosas por pagar juntas o un monto; reparte la base.
export async function pagarDeudaDesdeElPanel(datos: unknown) {
  const esquema = esquemaDeLaDeuda(diaEnArgentina(new Date()));
  return ejecutarAccion('encargado', esquema, datos, ({ cliente }, deuda) =>
    pagarDeuda(cliente, datosDeLaDeuda(deuda)),
  );
}
