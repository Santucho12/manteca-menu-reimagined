type Unidad = 'g' | 'ml' | 'unidad';
type Insumo = { id: string; nombre: string };

const AYUDAS: Record<Unidad, string> = {
  g: 'En gramos: 1 kg = 1.000 g.',
  ml: 'En ml: 1 litro = 1.000 ml.',
  unidad: 'En unidades: 1 huevo = 1.',
};

/** Debajo de la cantidad: en qué unidad va y cuánto es la grande (Santiago, 2026-11-28). */
export const ayudaDeLaCantidad = (unidad: Unidad | null) => (unidad ? AYUDAS[unidad] : undefined);

/**
 * Si cambiar el insumo de un renglón pide confirmar: solo cuando ya había otro elegido, así no
 * se pierde una cantidad cargada para otro insumo sin querer.
 */
export function cambioDeInsumo(anterior: string, nuevo: string, insumos: Insumo[]) {
  if (!anterior || anterior === nuevo) return null;
  const nombre = (id: string) => insumos.find((i) => i.id === id)?.nombre ?? '';
  return { desde: nombre(anterior), hacia: nombre(nuevo) };
}
