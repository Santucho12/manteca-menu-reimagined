import { UserSearch } from 'lucide-react';
import type { FilaDeUsuario } from '@/lib/usuarios/presentacion';
import { TarjetaDeUsuario } from './TarjetaDeUsuario';

export function ListaDeUsuarios({ filas, yo }: { filas: FilaDeUsuario[]; yo: string }) {
  if (filas.length === 0) {
    return (
      <div className="mx-6 mb-4 flex flex-col items-center gap-3 rounded-[24px] bg-slate-50 px-6 py-12 text-center md:mx-7">
        <UserSearch size={28} className="text-slate-400" aria-hidden="true" />
        <p className="font-display text-base font-bold text-slate-900">Sin cuentas</p>
        <p className="text-sm text-slate-500">No hay cuentas con esos filtros.</p>
      </div>
    );
  }
  return (
    <ul
      aria-label="Cuentas"
      className="grid grid-cols-1 gap-3 px-6 pb-2 md:grid-cols-2 md:px-7 xl:grid-cols-3"
    >
      {filas.map((fila) => (
        <TarjetaDeUsuario key={fila.id} fila={fila} yo={yo} />
      ))}
    </ul>
  );
}
