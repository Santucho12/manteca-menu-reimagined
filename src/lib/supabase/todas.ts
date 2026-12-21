type Respuesta = { data: unknown; error: { message: string } | null };

function leido<T>(respuesta: Respuesta, que: string): T[] {
  if (respuesta.error) throw new Error(`No pudimos leer ${que}: ${respuesta.error.message}`);
  return (respuesta.data ?? []) as T[];
}

const POR_TANDA = 1000;

/**
 * Supabase devuelve como mucho 1000 filas por respuesta y corta el resto sin avisar: se pide
 * de a tandas hasta que una venga incompleta. Cada consulta ordena de forma unica, para que
 * las tandas no se pisen.
 */
export async function todas<T>(
  pedir: (desde: number, hasta: number) => PromiseLike<Respuesta>,
  // Lo que dice el error si la base no responde: «No pudimos leer el reporte».
  que = 'los datos',
) {
  const filas: T[] = [];
  for (let desde = 0; ; desde += POR_TANDA) {
    const tanda = leido<T>(await pedir(desde, desde + POR_TANDA - 1), que);
    filas.push(...tanda);
    if (tanda.length < POR_TANDA) return filas;
  }
}
