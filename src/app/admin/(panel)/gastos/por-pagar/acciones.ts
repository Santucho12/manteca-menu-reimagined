'use server';

import { ejecutarAccion } from '@/lib/acceso/servidor';
import { editarPorPagar, esquemaPorPagarEditado } from '@/lib/gastos/editarPorPagar';

export async function editarPorPagarDesdeElPanel(datos: unknown) {
  return ejecutarAccion('encargado', esquemaPorPagarEditado, datos, ({ cliente }, cambios) =>
    editarPorPagar(cliente, cambios),
  );
}
