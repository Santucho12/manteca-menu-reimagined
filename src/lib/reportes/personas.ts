import type { CajaDePersona } from './caja';
import { formatearPesos } from '../plata';
import { cuantas, ticketPromedio } from './ventas';

/** Lo que devuelve reporte_ventas_por_persona. */
export type PersonaLeida = {
  persona_id: string | null;
  persona: string;
  ventas: number;
  monto_centavos: number;
  descuento_centavos: number;
  anuladas: number;
  anulado_centavos: number;
  editadas: number;
};

export type FilaDePersona = {
  clave: string;
  persona: string;
  ventas: number;
  montoCentavos: number;
  ticketCentavos: number | null;
  descuentoCentavos: number;
  anuladas: number;
  anuladoCentavos: number;
  editadas: number;
  cierres: number;
  conDiferencia: number;
  faltanteCentavos: number;
  sobranteCentavos: number;
};

const SIN_PERSONA = 'sin-persona';
const SIN_CAJA = { cierres: 0, conDiferencia: 0, faltanteCentavos: 0, sobranteCentavos: 0 };

const deLaCaja = (c: CajaDePersona | undefined) => ({
  cierres: c?.cierres ?? SIN_CAJA.cierres,
  conDiferencia: c?.conDiferencia ?? SIN_CAJA.conDiferencia,
  faltanteCentavos: c?.faltanteCentavos ?? SIN_CAJA.faltanteCentavos,
  sobranteCentavos: c?.sobranteCentavos ?? SIN_CAJA.sobranteCentavos,
});

function deLasVentas(v: PersonaLeida, caja: CajaDePersona | undefined): FilaDePersona {
  return {
    clave: v.persona_id ?? SIN_PERSONA,
    persona: v.persona,
    ventas: v.ventas,
    montoCentavos: v.monto_centavos,
    ticketCentavos: ticketPromedio(v.monto_centavos, v.ventas),
    descuentoCentavos: v.descuento_centavos,
    anuladas: v.anuladas,
    anuladoCentavos: v.anulado_centavos,
    editadas: v.editadas,
    ...deLaCaja(caja),
  };
}

const vacia = (id: string, caja: CajaDePersona): PersonaLeida => ({
  persona_id: id,
  persona: caja.persona,
  ventas: 0,
  monto_centavos: 0,
  descuento_centavos: 0,
  anuladas: 0,
  anulado_centavos: 0,
  editadas: 0,
});

const alFinal = (f: FilaDePersona) => Number(f.clave === SIN_PERSONA);

/**
 * Una fila por persona: lo que cobró con sus descuentos, anuladas y ediciones, y lo de sus cierres.
 * Lo que no tiene quién (viejo de Fudo) va al final.
 */
export function filasPorPersona(ventas: PersonaLeida[], caja: Map<string, CajaDePersona>) {
  const conVentas = new Set(ventas.map((v) => v.persona_id));
  const soloCaja = [...caja].filter(([id]) => !conVentas.has(id)).map(([id, c]) => vacia(id, c));
  return [...ventas, ...soloCaja]
    .map((v) => deLasVentas(v, v.persona_id ? caja.get(v.persona_id) : undefined))
    .sort(
      (a, b) =>
        alFinal(a) - alFinal(b) ||
        b.montoCentavos - a.montoCentavos ||
        a.persona.localeCompare(b.persona),
    );
}

/** La línea gris de una persona en el celular: «cobró $113.699,20 · 1 cierre». */
export const detalleDeLaPersona = (p: Pick<FilaDePersona, 'montoCentavos' | 'cierres'>) =>
  `cobró ${formatearPesos(p.montoCentavos)} · ${cuantas(p.cierres, 'cierre', 'cierres')}`;
