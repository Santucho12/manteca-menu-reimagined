/**
 * Los colores del frente bento (Santiago, 2026-11-21: "desde cero", bento, claro y luminoso). La
 * regla de color se mantiene: verde es que está bien, rojo que está mal o es una alerta, gris que
 * está apagado; violeta, rojo y naranja distinguen. Las clases van enteras para que Tailwind las
 * encuentre.
 */
export const TONOS = {
  bien: {
    suave: 'bg-emerald-50',
    texto: 'text-emerald-700',
    punto: 'bg-emerald-500',
    fuerte: 'bg-emerald-600',
  },
  mal: { suave: 'bg-rose-50', texto: 'text-rose-700', punto: 'bg-rose-500', fuerte: 'bg-rose-600' },
  apagado: {
    suave: 'bg-slate-100',
    texto: 'text-slate-600',
    punto: 'bg-slate-400',
    fuerte: 'bg-slate-500',
  },
  violeta: {
    suave: 'bg-violet-50',
    texto: 'text-violet-700',
    punto: 'bg-violet-500',
    fuerte: 'bg-violet-600',
  },
  naranja: {
    suave: 'bg-orange-50',
    texto: 'text-orange-700',
    punto: 'bg-orange-500',
    fuerte: 'bg-orange-500',
  },
  azul: {
    suave: 'bg-blue-50',
    texto: 'text-blue-700',
    punto: 'bg-blue-500',
    fuerte: 'bg-blue-600',
  },
  turquesa: {
    suave: 'bg-teal-50',
    texto: 'text-teal-700',
    punto: 'bg-teal-500',
    fuerte: 'bg-teal-600',
  },
  fucsia: {
    suave: 'bg-fuchsia-50',
    texto: 'text-fuchsia-700',
    punto: 'bg-fuchsia-500',
    fuerte: 'bg-fuchsia-600',
  },
  cielo: {
    suave: 'bg-sky-50',
    texto: 'text-sky-700',
    punto: 'bg-sky-500',
    fuerte: 'bg-sky-600',
  },
  amarillo: {
    suave: 'bg-yellow-50',
    texto: 'text-yellow-800',
    punto: 'bg-yellow-400',
    fuerte: 'bg-yellow-400',
  },
} as const;

export type Tono = keyof typeof TONOS;

/** La sombra de los bloques: grande, difusa y muy suave, para que floten sobre el fondo claro. */
export const FLOTA =
  'shadow-[0_1px_2px_rgba(16,24,40,0.04),0_18px_40px_-18px_rgba(16,24,40,0.18)] ring-1 ring-slate-900/[0.04]';
