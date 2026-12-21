import {
  Ban,
  Eye,
  KeyRound,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Trash2,
  Upload,
  type LucideIcon,
} from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { TONOS } from '@/components/bento/tonos';
import { cn } from '@/lib/utils';
import { lineaDeLaLista, tituloDelMovimiento } from '@/lib/auditoria/detalle';
import {
  datoDelRegistro,
  fechaYHora,
  quienFue,
  type Nombres,
  type RegistroDeAuditoria,
} from '@/lib/auditoria/textos';
import { tonoDeAccion } from '@/lib/panel/tonosDeLaRegla';

const ICONOS: Record<string, LucideIcon> = {
  alta: Plus,
  cambio: Pencil,
  anulacion: Ban,
  desactivacion: PowerOff,
  reactivacion: Power,
  baja: Trash2,
  reseteo_de_contrasena: KeyRound,
  cambio_de_contrasena: KeyRound,
  importacion: Upload,
};

// El ícono de la acción, chico: así entran más tarjetas.
function Icono({ accion }: { accion: string }) {
  const Dibujo = ICONOS[accion] ?? Pencil;
  const tono = TONOS[tonoDeAccion(accion)];
  return (
    <span
      className={cn('grid size-8 shrink-0 place-items-center rounded-xl', tono.suave, tono.texto)}
    >
      <Dibujo size={16} strokeWidth={2.2} aria-hidden="true" />
    </span>
  );
}

// 21/11/2026 23:53 -> 21/11/2026, 23:53
const cuando = (instante: string) => fechaYHora(instante).replace(' ', ', ');

/** Un movimiento en una tarjeta corta: título, cuándo, sus datos principales y quién. El detalle completo, con «Ver detalle». */
export function TarjetaDeMovimiento({
  registro,
  nombres,
}: {
  registro: RegistroDeAuditoria;
  nombres: Nombres;
}) {
  const linea = lineaDeLaLista(registro, nombres);
  return (
    // En el celular, cuándo y «Ver detalle» bajan debajo del texto: al costado lo dejaban en un
    // tercio de la tarjeta (pedido 218).
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-2xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200 sm:flex">
      <Icono accion={registro.accion} />
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="block font-display text-sm font-bold text-slate-900">
          {tituloDelMovimiento(registro)}
        </span>
        {/* Los datos bajan de renglón en lugar de cortarse (pedido 206). */}
        {linea ? (
          <span className="block text-[13px] wrap-break-word text-slate-600">{linea}</span>
        ) : null}
        <span className="block text-[11px] font-semibold text-slate-400">
          {quienFue(registro, nombres)} · {datoDelRegistro(registro).modulo}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5 max-sm:col-start-2 max-sm:flex-row max-sm:items-center max-sm:justify-between">
        <span className="text-xs tabular-nums text-slate-400">{cuando(registro.fecha)}</span>
        <BotonEnlace href={`/admin/auditoria/${registro.id}`} tamano="chico" icono={Eye}>
          Ver detalle
        </BotonEnlace>
      </span>
    </li>
  );
}
