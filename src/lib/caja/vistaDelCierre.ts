import { centavosDeCaja } from './esquemas';

const MEDIOS = ['efectivo', 'credito', 'debito', 'qr', 'transferencia'] as const;
const enCentavos = (texto: string) => centavosDeCaja(texto) ?? 0;

type LoEscrito = Record<(typeof MEDIOS)[number], string> & {
  quedaEnCaja?: string;
  retiros: { monto: string }[];
  gastos: { monto: string }[];
  ingresos?: { monto: string }[];
};

const sumaDe = (renglones: { monto: string }[]) =>
  renglones.reduce((suma, r) => suma + enCentavos(r.monto), 0);

/**
 * Lo que va contando quien carga, solo con lo que escribió: el cierre es a ciegas y no muestra lo
 * del sistema hasta guardar.
 */
export function contadoAlCargar(datos: LoEscrito) {
  return {
    mediosCentavos: MEDIOS.reduce((suma, medio) => suma + enCentavos(datos[medio]), 0),
    salidasCentavos: sumaDe([...datos.retiros, ...datos.gastos]),
    entradasCentavos: sumaDe(datos.ingresos ?? []),
    quedaCentavos: enCentavos(datos.quedaEnCaja ?? ''),
  };
}

type MedioDelCierre = {
  declaradoCentavos: number;
  esperadoCentavos: number;
  diferenciaCentavos: number;
};

/** Lo contado, lo esperado y la diferencia del cierre, sumando todos los medios. */
export function totalesDelCierre(medios: MedioDelCierre[]) {
  const suma = (campo: keyof MedioDelCierre) => medios.reduce((s, m) => s + m[campo], 0);
  return {
    contadoCentavos: suma('declaradoCentavos'),
    esperadoCentavos: suma('esperadoCentavos'),
    diferenciaCentavos: suma('diferenciaCentavos'),
  };
}
