import { Buscador } from '@/components/bento/Buscador';
import type { FiltrosDeLista } from '@/lib/usuarios/presentacion';
import { FiltroDeEstado } from './FiltroDeEstado';

const RUTA = '/admin/usuarios';

/** El buscador, que filtra mientras se escribe, y el estado de las cuentas. */
export function Filtros({ filtros }: { filtros: FiltrosDeLista }) {
  const conservados: Record<string, string> =
    filtros.estado === 'todos' ? {} : { estado: filtros.estado };
  return (
    <div role="search" className="flex flex-wrap items-center gap-2 px-6 pb-4 md:px-7">
      <Buscador
        etiqueta="Buscar por nombre o email"
        ruta={RUTA}
        filtros={conservados}
        valor={filtros.busqueda}
      />
      <FiltroDeEstado estado={filtros.estado} busqueda={filtros.busqueda} />
    </div>
  );
}
