type Categoria = { activo: boolean; de_sistema: boolean };

/** Las que se usan, las apagadas y las del sistema, cada grupo en el orden en que llegan. */
export function gruposDeCategorias<T extends Categoria>(categorias: T[]) {
  const propias = categorias.filter((c) => !c.de_sistema);
  return {
    activas: propias.filter((c) => c.activo),
    desactivadas: propias.filter((c) => !c.activo),
    delSistema: categorias.filter((c) => c.de_sistema),
  };
}

export function notaDeCategorias(categorias: Categoria[]): string {
  const cantidad = gruposDeCategorias(categorias).activas.length;
  return `${cantidad} ${cantidad === 1 ? 'activa' : 'activas'} · nada se borra`;
}
