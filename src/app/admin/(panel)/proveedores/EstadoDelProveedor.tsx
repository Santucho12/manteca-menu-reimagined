'use client';

import { BotonDeEstado } from '@/components/bento/BotonDeEstado';
import { cambiarEstadoDesdeElPanel } from './acciones';

/** Desactivar o reactivar: el proveedor no se borra y conserva lo que tiene cargado. */
export function EstadoDelProveedor({ id, activo }: { id: string; activo: boolean }) {
  return <BotonDeEstado id={id} activo={activo} cambiar={cambiarEstadoDesdeElPanel} />;
}
