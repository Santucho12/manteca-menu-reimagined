import { Ban, Banknote, Moon, Sun } from 'lucide-react';
import { Ficha, Fila } from '@/components/bento/Filas';
import { Chip, Vacio } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import type { FilaDeCierre } from '@/lib/caja/consultas';
import { diaDeLaSemana } from '@/lib/caja/diaDeLaSemana';
import { textosDeControles } from '@/lib/caja/controles';
import { textoDeDiferenciaDeMedio, tonoDeDiferencia } from '@/lib/caja/diferencias';
import { diferenciaDeFondo } from '@/lib/caja/fondo';
import { filasConNoAbrio, type DiaQueNoAbrio } from '@/lib/caja/noAbrioEnLaLista';
import { nombreDelTurno } from '@/lib/caja/turnos';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';
import { DiaSinAbrir } from './DiaSinAbrir';

type LaFila = FilaDeCierre | DiaQueNoAbrio;
const noAbrio = (fila: LaFila): fila is DiaQueNoAbrio => 'noAbrio' in fila;
const NADA = <span className="text-slate-300">—</span>;

function Estado({ fila, admin }: { fila: LaFila; admin: boolean }) {
  if (noAbrio(fila)) {
    return (
      <span className="relative z-10 flex items-center gap-2">
        <Chip>No abrió</Chip>
        {admin ? <DiaSinAbrir fecha={fila.fecha} marcar={false} /> : null}
      </span>
    );
  }
  if (fila.anulado) return <Chip>Anulado</Chip>;
  return fila.estado === 'cierra' ? (
    <Chip tono="bien">Cierra</Chip>
  ) : (
    <Chip tono="mal">Con diferencia</Chip>
  );
}

type PropsDeDiferencias = { cierre: FilaDeCierre; anterior?: number | null; clase?: string };

function Diferencias({ cierre, anterior, clase }: PropsDeDiferencias) {
  const fondo =
    anterior === undefined ? null : diferenciaDeFondo(cierre.fondoInicialCentavos, anterior);
  const tipos = textosDeControles(cierre.controles);
  const nada = cierre.diferencias.length === 0 && tipos.length === 0;
  return (
    <span className={cn('flex flex-wrap gap-1.5', clase)}>
      {nada ? <Chip tono="bien">Sin diferencia</Chip> : null}
      {cierre.diferencias.map((d) => (
        <Chip key={d.medio} tono={tonoDeDiferencia(cierre.estado) === 'rojo' ? 'mal' : 'apagado'}>
          {textoDeDiferenciaDeMedio(d)}
        </Chip>
      ))}
      {tipos.map((texto) => (
        <Chip key={texto} tono="mal">
          {texto}
        </Chip>
      ))}
      {fondo ? <Chip tono="mal">Fondo distinto</Chip> : null}
    </span>
  );
}

const Turno = ({ turno }: { turno: 1 | 2 }) => (
  <Chip tono={turno === 1 ? 'amarillo' : 'violeta'} icono={turno === 1 ? Sun : Moon}>
    {nombreDelTurno(turno)}
  </Chip>
);

const Fecha = ({ fecha }: { fecha: string }) => (
  <span className="leading-tight">
    <span className="block">{fechaParaMostrar(fecha)}</span>
    <span className="block text-xs font-normal capitalize text-slate-400">
      {diaDeLaSemana(fecha).toLowerCase()}
    </span>
  </span>
);

const Pesos = ({ centavos }: { centavos: number }) => (
  <span className="tabular-nums">{formatearPesos(centavos)}</span>
);

const columnas = (admin: boolean, fondos?: Map<string, number | null>): Columna<LaFila>[] => [
  { titulo: 'Fecha', ancho: 'minmax(0,0.9fr)', celda: (f) => <Fecha fecha={f.fecha} /> },
  {
    titulo: 'Turno',
    ancho: 'minmax(0,0.9fr)',
    celda: (f) => (noAbrio(f) ? NADA : <Turno turno={f.turno} />),
  },
  { titulo: 'Quién cerró', celda: (f) => (noAbrio(f) ? NADA : f.persona) },
  {
    titulo: 'Inició con',
    celda: (f) => (noAbrio(f) ? NADA : <Pesos centavos={f.fondoInicialCentavos} />),
  },
  {
    titulo: 'Cerró con',
    celda: (f) => (noAbrio(f) ? NADA : <Pesos centavos={f.quedaEnCajaCentavos} />),
  },
  {
    titulo: 'Retiros',

    celda: (f) =>
      noAbrio(f) || f.retirosCentavos === 0 ? (
        NADA
      ) : (
        <span className="tabular-nums">{formatearPesos(f.retirosCentavos)}</span>
      ),
  },
  {
    titulo: 'Diferencia',
    ancho: 'minmax(0,1.6fr)',
    celda: (f) =>
      noAbrio(f) ? (
        <span className="text-slate-400">El local no abrió</span>
      ) : (
        <Diferencias
          cierre={f}
          anterior={fondos ? (fondos.get(f.id) ?? null) : undefined}
          clase="justify-center"
        />
      ),
  },
  {
    titulo: 'Estado',

    ancho: 'minmax(0,1.1fr)',
    celda: (f) => <Estado fila={f} admin={admin} />,
  },
];

function Tarjeta({
  fila,
  admin,
  fondos,
}: {
  fila: LaFila;
  admin: boolean;
  fondos?: Map<string, number | null>;
}) {
  if (noAbrio(fila)) {
    return (
      <Fila
        apagada
        ficha={<Ficha icono={Ban} />}
        titulo={fechaParaMostrar(fila.fecha)}
        detalle="El local no abrió"
        acciones={admin ? <DiaSinAbrir fecha={fila.fecha} marcar={false} /> : undefined}
      />
    );
  }
  const detalle = [nombreDelTurno(fila.turno), fila.persona].join(' · ');
  return (
    <Fila
      href={`/admin/caja/cierres/${fila.id}`}
      apagada={fila.anulado}
      ficha={
        <Ficha
          icono={fila.turno === 1 ? Sun : Moon}
          tono={fila.anulado ? 'apagado' : fila.turno === 1 ? 'amarillo' : 'violeta'}
        />
      }
      titulo={`${diaDeLaSemana(fila.fecha)} ${fechaParaMostrar(fila.fecha)}`}
      detalle={detalle}
      // Lo retirado, que en la computadora tiene su columna (pedido 214).
      chips={
        <>
          <Diferencias
            cierre={fila}
            anterior={fondos ? (fondos.get(fila.id) ?? null) : undefined}
          />
          {fila.retirosCentavos > 0 ? (
            <Chip>Retiros {formatearPesos(fila.retirosCentavos)}</Chip>
          ) : null}
        </>
      }
      derecha={<Estado fila={fila} admin={admin} />}
    />
  );
}

type Props = {
  filas: FilaDeCierre[];
  noAbrio?: string[];
  primera?: boolean;
  ultima?: boolean;
  /** Lo que quedó en el cierre anterior a cada uno: solo lo pide el control del admin. */
  fondos?: Map<string, number | null>;
  admin?: boolean;
};

/** Los cierres con los días que el local no abrió en su lugar, de la fecha más nueva a la más vieja. */
export function FilasDeCierres({ fondos, admin = false, ...props }: Props) {
  const filas = filasConNoAbrio(
    props.filas,
    props.noAbrio ?? [],
    props.primera ?? true,
    props.ultima ?? true,
  );
  if (filas.length === 0)
    return (
      <Vacio
        enTarjeta
        icono={Banknote}
        titulo="Sin cierres"
        texto="No hay cierres en estas fechas."
      />
    );
  return (
    <Tabla
      etiqueta="Cierres"
      filas={filas}
      clave={(f) => (noAbrio(f) ? `no-abrio-${f.fecha}` : f.id)}
      columnas={columnas(admin, fondos)}
      enlace={(f) => (noAbrio(f) ? undefined : `/admin/caja/cierres/${f.id}`)}
      apagada={(f) => noAbrio(f) || f.anulado}
      tarjeta={(f) => <Tarjeta fila={f} admin={admin} fondos={fondos} />}
    />
  );
}
