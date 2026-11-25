import { KeyRound } from 'lucide-react';
import { textoDeTemporal } from '@/lib/usuarios/pantalla';

/** Se ve una sola vez: no se guarda en ningún lado y al recargar desaparece. */
export function ContrasenaTemporal({ nombre, contrasena }: { nombre: string; contrasena: string }) {
  return (
    <div className="space-y-2 rounded-[20px] bg-emerald-50 p-4">
      <div className="flex items-start gap-3 text-emerald-900">
        <KeyRound size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-sm font-semibold">{textoDeTemporal(nombre)}</p>
      </div>
      <output
        aria-label="Contraseña temporal"
        className="block break-all rounded-2xl bg-white px-4 py-3 font-mono text-lg font-bold tracking-wider text-emerald-900"
      >
        {contrasena}
      </output>
    </div>
  );
}
