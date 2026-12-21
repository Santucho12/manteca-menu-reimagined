import { nombreDeMedio } from '../caja/pantalla';
import { fechaYHora } from '../auditoria/textos';
import { formatearPesos } from '../plata';
import { textosDeRenglones, type RenglonDeVenta } from './renglonesEditados';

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

const pesos = (v: unknown) => formatearPesos(Number(v));
const textoDePagos = (pagos: Pago[]) =>
  pagos
    .map(
      (p) =>
        `${nombreDeMedio(p.medio as Parameters<typeof nombreDeMedio>[0])} ${pesos(p.monto_centavos)}`,
    )
    .join(' + ');

function descuentoDe(d: Dato): string {
  const monto = Number(d.descuento_centavos ?? 0);
  if (monto === 0) return 'Sin descuento';
  return d.motivo_descuento ? `${pesos(monto)} (${String(d.motivo_descuento)})` : pesos(monto);
}

type Canales = Map<string, string>;
type Textos = { antes: string; despues: string };
type CampoEditable = {
  clave: string;
  campo: string;
  textos: (antes: Dato, despues: Dato, canales: Canales) => Textos;
};

const deCadaLado =
  (texto: (d: Dato, canales: Canales) => string): CampoEditable['textos'] =>
  (antes, despues, canales) => ({ antes: texto(antes, canales), despues: texto(despues, canales) });

// Cada campo que se sabe mostrar: cómo se llama y cómo se lee su valor.
const CAMPOS: CampoEditable[] = [
  { clave: 'total_centavos', campo: 'Total', textos: deCadaLado((d) => pesos(d.total_centavos)) },
  {
    clave: 'canal_id',
    campo: 'Tipo de venta',
    textos: deCadaLado((d, canales) => canales.get(String(d.canal_id)) ?? 'Otro tipo de venta'),
  },
  { clave: 'pagos', campo: 'Cobro', textos: deCadaLado((d) => textoDePagos(d.pagos as Pago[])) },
  {
    clave: 'renglones',
    campo: 'Productos',
    textos: (antes, despues) =>
      textosDeRenglones(antes.renglones as RenglonDeVenta[], despues.renglones as RenglonDeVenta[]),
  },
  { clave: 'descuento_centavos', campo: 'Descuento', textos: deCadaLado(descuentoDe) },
];

function cambiosDe(antes: Dato, despues: Dato, canales: Canales): CambioDeEdicion[] {
  return CAMPOS.filter(({ clave }) => clave in antes && clave in despues)
    .filter(({ clave }) => JSON.stringify(antes[clave]) !== JSON.stringify(despues[clave]))
    .map(({ campo, textos }) => ({ campo, ...textos(antes, despues, canales) }));
}

const juntar = (filas: FilaDeAuditoriaDeVenta[], lado: 'antes' | 'despues'): Dato =>
  Object.assign({}, ...filas.map((f) => f[lado] ?? {}));

/**
 * Cada edición de la venta (los cambios con motivo), la más nueva primero, con lo que cambió.
 * `canales` son los nombres de los tipos de venta, por su id.
 */
export function edicionesDeLaVenta(
  filas: FilaDeAuditoriaDeVenta[],
  canales: Canales = new Map(),
): EdicionDeVenta[] {
  const grupos = [...Map.groupBy(filas, (f) => f.fecha).entries()]
    .filter(([, grupo]) => grupo.some((f) => f.motivo))
    .sort(([a], [b]) => b.localeCompare(a));
  return grupos.map(([, grupo]) => {
    const conMotivo = grupo.find((f) => f.motivo)!;
    return {
      fecha: fechaYHora(conMotivo.fecha),
      persona: conMotivo.persona ?? 'El sistema',
      motivo: conMotivo.motivo!,
      cambios: cambiosDe(juntar(grupo, 'antes'), juntar(grupo, 'despues'), canales),
    };
  });
}
