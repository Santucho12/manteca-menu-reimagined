export type GastoParaAgrupar = {
  id: string;
  categoria_id: string;
  categoria: string;
  monto_centavos: number;
  fecha: string;
  descripcion: string | null;
  /** Una nota de crédito resta del total, pero no se cuenta como gasto (pedido 223). */
  es_nota_de_credito: boolean;
};
export type GastoDeCategoria = {
  id: string;
  fecha: string;
  descripcion: string | null;
  montoCentavos: number;
};
export type ResumenDeCategoria = {
  categoriaId: string;
  nombre: string;
  /** Los gastos, sin las notas de crédito. */
  cantidad: number;
  /** Las notas de crédito, que restan del total (pedido 223). */
  notas: number;
  totalCentavos: number;
  /** Los gastos de la categoria, el mas reciente primero. */
  gastos: GastoDeCategoria[];
};

function sumar(previo: ResumenDeCategoria | undefined, g: GastoParaAgrupar): ResumenDeCategoria {
  const gasto = {
    id: g.id,
    fecha: g.fecha,
    descripcion: g.descripcion,
    montoCentavos: g.monto_centavos,
  };
  const esNota = g.es_nota_de_credito ? 1 : 0;
  return {
    categoriaId: g.categoria_id,
    nombre: g.categoria,
    cantidad: (previo?.cantidad ?? 0) + 1 - esNota,
    notas: (previo?.notas ?? 0) + esNota,
    totalCentavos: (previo?.totalCentavos ?? 0) + g.monto_centavos,
    gastos: [...(previo?.gastos ?? []), gasto].sort((a, b) => b.fecha.localeCompare(a.fecha)),
  };
}

/** Cuantos gastos y cuanto suman por categoria: la que mas suma primero, y a igual total por nombre. */
export function agruparPorCategoria(gastos: GastoParaAgrupar[]): ResumenDeCategoria[] {
  const porCategoria = new Map<string, ResumenDeCategoria>();
  for (const g of gastos)
    porCategoria.set(g.categoria_id, sumar(porCategoria.get(g.categoria_id), g));
  return [...porCategoria.values()].sort(
    (a, b) => b.totalCentavos - a.totalCentavos || a.nombre.localeCompare(b.nombre),
  );
}

type Conteo = { cantidad: number; notas: number };

const textoDeGastos = (n: number) => (n === 1 ? '1 gasto' : `${n} gastos`);
const textoDeNotas = (n: number) => (n === 1 ? '1 nota de crédito' : `${n} notas de crédito`);

/** «3 gastos · 2 notas de crédito»: las notas van aparte, y solo si hay (pedido 223). */
export function gastosYNotas({ cantidad, notas }: Conteo): string {
  if (notas === 0) return textoDeGastos(cantidad);
  if (cantidad === 0) return textoDeNotas(notas);
  return `${textoDeGastos(cantidad)} · ${textoDeNotas(notas)}`;
}

/** En la fila de una categoría, los gastos van al lado de la barra y las notas debajo (pedido 223). */
export const conteoDeLaFila = ({ cantidad, notas }: Conteo) => ({
  gastos: cantidad > 0 ? textoDeGastos(cantidad) : null,
  notas: notas > 0 ? (notas === 1 ? '1 nota' : `${notas} notas`) : null,
});
