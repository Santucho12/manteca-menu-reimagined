import { z } from 'zod';
import { horaYDia } from '../auditoria/textos';
import { montoParaEditar } from '../gastos/plata';
import { centavosDeCaja, montoMayorQueCero } from './esquemas';

/**
 * Lo que sale o entra de la caja durante el turno, anotado en el momento (Santiago, 2026-11-21,
 * pedido 105). El gasto es un gasto: va a Gastos con su categoría. El retiro y el ingreso quedan en
 * la caja. Todo viene cargado en el cierre del turno.
 */
export const TIPOS_DE_MOVIMIENTO = ['retiro', 'ingreso', 'gasto'] as const;
export type TipoDeMovimiento = (typeof TIPOS_DE_MOVIMIENTO)[number];

const TEXTOS: Record<TipoDeMovimiento, { nombre: string; falta: string; largo: number }> = {
  retiro: { nombre: 'Retiro', falta: 'Escribí quién retiró.', largo: 80 },
  ingreso: { nombre: 'Ingreso', falta: 'Escribí de dónde vino.', largo: 80 },
  gasto: { nombre: 'Gasto con la caja', falta: 'Escribí qué se pagó.', largo: 200 },
};

export const textoDelTipo = (tipo: TipoDeMovimiento) => TEXTOS[tipo].nombre;

const base = z.object({
  tipo: z.enum(TIPOS_DE_MOVIMIENTO, 'Elegí qué se anota.'),
  monto: montoMayorQueCero,
  detalle: z.string().trim(),
  categoriaId: z.union([z.literal(''), z.uuid()]),
  /** Cuándo se tocó Guardar: sin internet se manda después y queda en ese turno (pedido 248). */
  anotadoEn: z.iso.datetime().optional(),
});
type Movimiento = z.infer<typeof base>;

// El detalle y la categoría dependen del tipo: el gasto la pide y admite un texto más largo.
function segunElTipo(datos: Movimiento, ctx: z.RefinementCtx) {
  const { falta, largo } = TEXTOS[datos.tipo];
  const problema = (path: string, message: string) =>
    ctx.addIssue({ code: 'custom', path: [path], message });
  if (datos.detalle === '') problema('detalle', falta);
  else if (datos.detalle.length > largo) problema('detalle', `Usá hasta ${largo} caracteres.`);
  if (datos.tipo === 'gasto' && datos.categoriaId === '')
    problema('categoriaId', 'Elegí la categoría.');
}

export const esquemaMovimiento = base.superRefine(segunElTipo);
export type DatosDeMovimiento = z.infer<typeof esquemaMovimiento>;

/** Lo que recibe la función de la base: el turno, el local y quién lo anota salen de la sesión. */
export const movimientoParaLaBase = (datos: DatosDeMovimiento) => ({
  tipo: datos.tipo,
  monto_centavos: centavosDeCaja(datos.monto)!,
  detalle: datos.detalle,
  categoria_id: datos.tipo === 'gasto' ? datos.categoriaId : null,
  ...(datos.anotadoEn ? { anotado_en: datos.anotadoEn } : {}),
});

export const esquemaAnulacionDeMovimiento = z.object({
  id: z.uuid(),
  motivo: z.string().trim().min(3, 'Escribí el motivo.').max(300, 'Usá hasta 300 caracteres.'),
});

/** Lo anotado en el turno abierto, como lo devuelve caja_movimientos_del_turno. */
export type MovimientoDelTurno = {
  id: string;
  tipo: TipoDeMovimiento;
  montoCentavos: number;
  detalle: string;
  categoriaId: string | null;
  categoria: string | null;
  persona: string;
  /** Cuándo se anotó (UTC). */
  hora: string;
  /** Anula quien lo anotó, o el admin: lo decide la base. */
  puedeAnular: boolean;
};

/** Algo que se anoto en el turno y se saco al guardar el cierre: el admin lo ve en su detalle. */
export type AnotadoYSacado = {
  tipo: TipoDeMovimiento;
  texto: string;
  montoCentavos: number;
  persona: string;
};

type MovimientoSacado = {
  tipo: 'retiro' | 'ingreso';
  detalle: string;
  monto_centavos: number;
  persona: string | null;
};
type GastoSacado = { descripcion: string | null; monto_centavos: number; persona: string | null };

/** Retiros e ingresos primero y los gastos despues, cada uno con quien lo anoto. */
export function anotadoYSacado(
  movimientos: MovimientoSacado[],
  gastos: GastoSacado[],
): AnotadoYSacado[] {
  return [
    ...movimientos.map((m) => ({
      tipo: m.tipo,
      texto: m.detalle,
      montoCentavos: m.monto_centavos,
      persona: m.persona ?? 'Usuario',
    })),
    ...gastos.map((g) => ({
      tipo: 'gasto' as const,
      texto: g.descripcion ?? 'Gasto',
      montoCentavos: g.monto_centavos,
      persona: g.persona ?? 'Usuario',
    })),
  ];
}

/** Lo que elige quien anota un gasto: primero el pedido, despues cada categoria. */
export const opcionesDeCategoria = (categorias: { id: string; nombre: string }[]) => [
  { valor: '', texto: 'Elegí la categoría' },
  ...categorias.map((c) => ({ valor: c.id, texto: c.nombre })),
];

/** Una fila de caja_movimientos_del_turno, tal como la devuelve la base. */
export type FilaDeMovimiento = {
  id: string;
  tipo: TipoDeMovimiento;
  monto_centavos: number;
  detalle: string;
  categoria_id: string | null;
  categoria: string | null;
  persona: string;
  hora: string;
  puede_anular: boolean;
};

export const movimientoDeLaBase = (f: FilaDeMovimiento): MovimientoDelTurno => ({
  id: f.id,
  tipo: f.tipo,
  montoCentavos: f.monto_centavos,
  detalle: f.detalle,
  categoriaId: f.categoria_id,
  categoria: f.categoria,
  persona: f.persona,
  hora: f.hora,
  puedeAnular: f.puede_anular,
});

const deTipo = (movimientos: MovimientoDelTurno[], tipo: TipoDeMovimiento) =>
  movimientos.filter((m) => m.tipo === tipo);

const montoDe = (m: MovimientoDelTurno) => montoParaEditar(m.montoCentavos);

const comoRetiro = (m: MovimientoDelTurno) => ({
  monto: montoDe(m),
  quien: m.detalle,
  movimientoId: m.id,
});

const comoIngreso = (m: MovimientoDelTurno) => ({
  monto: montoDe(m),
  detalle: m.detalle,
  movimientoId: m.id,
});

const comoGasto = (m: MovimientoDelTurno) => ({
  monto: montoDe(m),
  descripcion: m.detalle,
  categoriaId: m.categoriaId ?? '',
  gastoId: m.id,
});

/** Los renglones con que arranca el cierre: lo anotado, para corregirlo o sacarlo si hace falta. */
export function renglonesDelTurno(movimientos: MovimientoDelTurno[]) {
  return {
    retiros: deTipo(movimientos, 'retiro').map(comoRetiro),
    ingresos: deTipo(movimientos, 'ingreso').map(comoIngreso),
    gastos: deTipo(movimientos, 'gasto').map(comoGasto),
    vistos: movimientos.map((m) => m.id),
  };
}

/** "14:05 · lo anotó Juan": cuándo y quién, en la hora de Argentina. */
export const notaDelAnotado = (m: Pick<MovimientoDelTurno, 'hora' | 'persona'>) =>
  `${horaYDia(m.hora).hora} · lo anotó ${m.persona}`;
