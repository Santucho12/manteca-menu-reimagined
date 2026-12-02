export type Variacion = { diferenciaCentavos: number; porcentaje: number | null } | null;

/** Contra un periodo sin datos no hay variacion; contra cero, solo la diferencia. */
export function variacion(actual: number, anterior: number | null): Variacion {
  if (anterior === null) return null;
  const diferenciaCentavos = actual - anterior;
  const porcentaje =
    anterior === 0 ? null : Math.round((diferenciaCentavos * 1000) / Math.abs(anterior)) / 10;
  return { diferenciaCentavos, porcentaje };
}
