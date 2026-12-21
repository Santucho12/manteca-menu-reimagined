type Medida = '' | 'unidades' | 'gramos';
export type FormaComun = { nombre: string; medida: Medida; cantidad: string };
type FormaEscrita = { nombre?: string; medida?: Medida; cantidad?: string };

/** Las formas de venta de una panadería, para agregarlas con un toque. */
export const FORMAS_COMUNES: FormaComun[] = [
  { nombre: 'Unidad', medida: 'unidades', cantidad: '1' },
  { nombre: 'Media docena', medida: 'unidades', cantidad: '6' },
  { nombre: 'Docena', medida: 'unidades', cantidad: '12' },
  { nombre: 'Por cuarto', medida: 'gramos', cantidad: '250' },
  { nombre: 'Por medio kilo', medida: 'gramos', cantidad: '500' },
  { nombre: 'Por kilo', medida: 'gramos', cantidad: '1000' },
];

/** Las formas comunes que la categoría todavía no tiene. */
export function formasParaAgregar(nombres: string[]): FormaComun[] {
  const tiene = new Set(nombres.map((n) => n.trim().toLowerCase()));
  return FORMAS_COMUNES.filter((f) => !tiene.has(f.nombre.toLowerCase()));
}

/** Lo que significa la forma, en una frase: cuánto trae o que se cobra por peso. */
export function fraseDeLaForma({ nombre = '', medida = '', cantidad = '' }: FormaEscrita): string {
  const forma = nombre.trim();
  if (!forma) return 'Escribile un nombre, como Docena o Unidad.';
  if (!medida) return `${forma} no lleva medida: se vende entero.`;
  const cuanto = cantidad.trim();
  if (!cuanto) return `Escribí cuántas ${medida} trae una ${forma}.`;
  if (medida === 'gramos') return `${forma} se cobra por peso: ${cuanto} gramos.`;
  return `Una ${forma} trae ${cuanto} ${cuanto === '1' ? 'unidad' : 'unidades'}.`;
}

/** Lo que se pierde al quitar una forma ya guardada; la recién agregada se quita sin preguntar. */
export function avisoAlQuitar({ id, nombre }: { id: string; nombre: string }): string | null {
  if (!id) return null;
  return `¿Quitar ${nombre.trim() || 'esta forma'}? Se pierden los precios propios, las recetas y el packaging que tenía. Si después la agregás de nuevo, arranca de cero.`;
}
