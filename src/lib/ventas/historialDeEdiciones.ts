import { nombreDeMedio } from '../caja/pantalla';
import { fechaYHora } from '../auditoria/textos';
import { formatearPesos } from '../plata';

type Dato = Record<string, unknown>;
export type FilaDeAuditoriaDeVenta = {
  fecha: string;
  persona: string | null;
  motivo: string | null;
  antes: Dato | null;
  despues: Dato | null;
};
export type CambioDeEdicion = { campo: string; antes: string; despues: string };
export type EdicionDeVenta = {
  fecha: string;
  persona: string;
  motivo: string;
  cambios: CambioDeEdicion[];
};

type Pago = { medio: string; monto_centavos: number };
type Renglon = { cantidad: number; descripcion: string };

const pesos = (v: unknown) => formatearPesos(Number(v));
const textoDePagos = (pagos: Pago[]) =>
  pagos
    .map(
      (p) =>
        `${nombreDeMedio(p.medio as Parameters<typeof nombreDeMedio>[0])} ${pesos(p.monto_centavos)}`,
    )
    .join(' + ');
const textoDeRenglones = (r: Renglon[]) =>
  r.map((x) => `${x.cantidad} × ${x.descripcion}`).join(', ');

function descuentoDe(d: Dato): string {
  const monto = Number(d.descuento_centavos ?? 0);
  if (monto === 0) return 'Sin descuento';
  return d.motivo_descuento ? `${pesos(monto)} (${String(d.motivo_descuento)})` : pesos(monto);
}

// Cada campo que se sabe mostrar: cómo se llama y cómo se lee su valor.
const CAMPOS: { clave: string; campo: string; texto: (d: Dato) => string }[] = [
  { clave: 'total_centavos', campo: 'Total', texto: (d) => pesos(d.total_centavos) },
  { clave: 'pagos', campo: 'Cobro', texto: (d) => textoDePagos(d.pagos as Pago[]) },
  {
    clave: 'renglones',
    campo: 'Productos',
    texto: (d) => textoDeRenglones(d.renglones as Renglon[]),
  },
  { clave: 'descuento_centavos', campo: 'Descuento', texto: descuentoDe },
];

function cambiosDe(antes: Dato, despues: Dato): CambioDeEdicion[] {
  return CAMPOS.filter(({ clave }) => clave in antes && clave in despues)
    .filter(({ clave }) => JSON.stringify(antes[clave]) !== JSON.stringify(despues[clave]))
    .map(({ campo, texto }) => ({ campo, antes: texto(antes), despues: texto(despues) }));
}

const juntar = (filas: FilaDeAuditoriaDeVenta[], lado: 'antes' | 'despues'): Dato =>
  Object.assign({}, ...filas.map((f) => f[lado] ?? {}));

/** Cada edición de la venta (los cambios con motivo), la más nueva primero, con lo que cambió. */
export function edicionesDeLaVenta(filas: FilaDeAuditoriaDeVenta[]): EdicionDeVenta[] {
  const grupos = [...Map.groupBy(filas, (f) => f.fecha).entries()]
    .filter(([, grupo]) => grupo.some((f) => f.motivo))
    .sort(([a], [b]) => b.localeCompare(a));
  return grupos.map(([, grupo]) => {
    const conMotivo = grupo.find((f) => f.motivo)!;
    return {
      fecha: fechaYHora(conMotivo.fecha),
      persona: conMotivo.persona ?? 'El sistema',
      motivo: conMotivo.motivo!,
      cambios: cambiosDe(juntar(grupo, 'antes'), juntar(grupo, 'despues')),
    };
  });
}
