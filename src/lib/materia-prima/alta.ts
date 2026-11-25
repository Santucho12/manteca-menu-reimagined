/**
 * Cargar un insumo va en dos pasos (Santiago, 2026-11-24): el insumo y, enseguida, cómo se
 * compra. El segundo se puede saltar, pero se recomienda: sin forma de compra no tiene precio.
 */
export function rutaDelSegundoPaso(id: string): string {
  return `/admin/materia-prima/${id}/formas/nueva?paso=2`;
}

export function esElSegundoPaso(paso: string | string[] | undefined): boolean {
  return paso === '2';
}

/**
 * Las formas de compra se suman desde la ficha o desde Editar (Santiago, 2026-11-24): al
 * guardar, o al cancelar, se vuelve a donde se estaba.
 */
export function rutaParaSumarFormas(id: string, desde?: 'editar'): string {
  return rutaDeLaForma(id, 'nueva', desde);
}

export function rutaDeLaForma(id: string, formaId: string, desde?: 'editar'): string {
  const ruta = `/admin/materia-prima/${id}/formas/${formaId}`;
  return desde ? `${ruta}?desde=${desde}` : ruta;
}

export function vueltaDeLasFormas(id: string, desde: string | string[] | undefined): string {
  const ficha = `/admin/materia-prima/${id}`;
  return desde === 'editar' ? `${ficha}/editar` : ficha;
}

export type EstadoDelPaso = 'hecho' | 'actual' | 'falta';
export type Paso = { numero: number; titulo: string; estado: EstadoDelPaso };

const PASOS = ['Datos del insumo', 'Cómo se compra'];

/** El indicador de arriba del alta: qué paso ya se hizo y en cuál se está. */
export function pasosDelAlta(actual: 1 | 2): Paso[] {
  return PASOS.map((titulo, i) => {
    const numero = i + 1;
    const estado = numero < actual ? 'hecho' : numero === actual ? 'actual' : 'falta';
    return { numero, titulo, estado };
  });
}
