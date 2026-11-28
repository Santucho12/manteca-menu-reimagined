import { Banknote, BarChart3, Table2, Users } from 'lucide-react';
import type { Metadata } from 'next';
import { Fila } from '@/components/bento/Filas';
import { Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { GraficoDeBarras } from '@/components/reportes/Graficos';
import { BloqueDeReporte, PaginasDeReporte } from '@/components/reportes/Partes';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { turnosPendientes } from '@/lib/caja/consultasDeTurnos';
import { textoDeDiferencia } from '@/lib/caja/pantalla';
import { diasSinAbrir } from '@/lib/caja/sinAbrir';
import { nombreDelTurno } from '@/lib/caja/turnos';
import { diaEnArgentina } from '@/lib/fechas';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import {
  diferenciasDelGrafico,
  filasDeCaja,
  MAXIMO_DE_DIFERENCIAS,
  resumenPorEmpleado,
  type FilaDeCaja,
  type ResumenDeEmpleado,
} from '@/lib/reportes/caja';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { cierresDelPeriodo } from '@/lib/reportes/consultas';
import { paginaDe } from '@/lib/reportes/paginas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { cuantas } from '@/lib/reportes/ventas';

export const metadata: Metadata = { title: 'Caja' };

const RUTA = '/admin/reportes/caja';

// Cierra justo en verde; con diferencia en rojo; sin cierre o sin abrir, en gris.
function Diferencia({ fila }: { fila: FilaDeCaja }) {
  if (!fila.cierre) return <Chip>{fila.noAbrio ? 'No abrió' : 'Sin cierre'}</Chip>;
  const d = fila.cierre.diferenciaCentavos;
  return <Chip tono={d === 0 ? 'bien' : 'mal'}>{textoDeDiferencia(d)}</Chip>;
}

const COLUMNAS: Columna<FilaDeCaja>[] = [
  {
    titulo: 'Día',
    celda: (f) => <span className="tabular-nums">{fechaParaMostrar(f.fecha)}</span>,
  },
  { titulo: 'Turno', celda: (f) => (f.turno ? nombreDelTurno(f.turno) : '—') },
  { titulo: 'Cargó', celda: (f) => f.cierre?.persona ?? '—' },
  {
    titulo: 'Declarado',
    celda: (f) =>
      f.cierre ? (
        <span className="tabular-nums">{formatearPesos(f.cierre.declaradoCentavos)}</span>
      ) : (
        '—'
      ),
  },
  { titulo: 'Diferencia', ancho: 'minmax(0,1.3fr)', celda: (f) => <Diferencia fila={f} /> },
];

/** Lo que faltó o sobró a una persona: en rojo si hay, en gris si no. */
const Monto = ({ centavos }: { centavos: number }) =>
  centavos ? <Chip tono="mal">{formatearPesos(centavos)}</Chip> : <Chip>—</Chip>;

const COLUMNAS_DE_EMPLEADO: Columna<ResumenDeEmpleado>[] = [
  { titulo: 'Persona', ancho: 'minmax(0,1.4fr)', celda: (r) => r.persona },
  { titulo: 'Cierres', celda: (r) => <span className="tabular-nums">{r.cierres}</span> },
  { titulo: 'Faltó', celda: (r) => <Monto centavos={r.faltanteCentavos} /> },
  { titulo: 'Sobró', celda: (r) => <Monto centavos={r.sobranteCentavos} /> },
];

function Diferencias({ diferencias }: { diferencias: ReturnType<typeof diferenciasDelGrafico> }) {
  return (
    <BloqueDeReporte
      titulo="Diferencia de cada cierre"
      nota={`Solo los cierres con diferencia; si son muchos, las ${MAXIMO_DE_DIFERENCIAS} más grandes. Negativo es faltante; positivo, sobrante.`}
      icono={BarChart3}
      tono="azul"
    >
      {diferencias.length === 0 ? (
        <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 md:mx-7">
          Ningún cierre tiene diferencia: todos cerraron justo.
        </p>
      ) : (
        <GraficoDeBarras
          datos={diferencias}
          etiqueta="Gráfico de la diferencia de cada cierre"
          color={COLOR_DE_REPORTE.caja}
          limite={diferencias.length}
          altoDeBarra={24}
        />
      )}
    </BloqueDeReporte>
  );
}

function CierresPorDia({
  pagina,
  periodos,
}: {
  pagina: ReturnType<typeof paginaDe<FilaDeCaja>>;
  periodos: ReturnType<typeof periodosDelReporte>;
}) {
  return (
    <BloqueDeReporte
      titulo="Cierres por día"
      nota="Del más nuevo al más viejo, con los turnos sin cierre."
      icono={Table2}
      tono="apagado"
    >
      <Tabla
        etiqueta="Cierres por día"
        filas={pagina.filas}
        clave={(f) => `${f.fecha}-${f.turno ?? 0}`}
        columnas={COLUMNAS}
        tarjeta={(f) => (
          <Fila
            ficha={null}
            titulo={fechaParaMostrar(f.fecha)}
            detalle={[f.turno ? nombreDelTurno(f.turno) : null, f.cierre?.persona]
              .filter(Boolean)
              .join(' · ')}
            chips={<Diferencia fila={f} />}
          />
        )}
      />
      <PaginasDeReporte
        ruta={RUTA}
        periodos={periodos}
        pagina={pagina.pagina}
        paginas={pagina.paginas}
      />
    </BloqueDeReporte>
  );
}

function PorEmpleado({ cierres }: { cierres: Parameters<typeof resumenPorEmpleado>[0] }) {
  return (
    <BloqueDeReporte titulo="Por empleado" icono={Users} tono="violeta">
      <Tabla
        etiqueta="Por empleado"
        filas={resumenPorEmpleado(cierres)}
        clave={(r) => r.persona}
        columnas={COLUMNAS_DE_EMPLEADO}
        tarjeta={(r) => (
          <Fila
            ficha={null}
            titulo={r.persona}
            detalle={`${cuantas(r.cierres, 'cierre', 'cierres')} · faltó ${formatearPesos(r.faltanteCentavos)} · sobró ${formatearPesos(r.sobranteCentavos)}`}
          />
        )}
      />
    </BloqueDeReporte>
  );
}

export default async function ReporteDeCaja({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { desde, hasta } = periodos.actual;
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([
      cierresDelPeriodo(c, periodos.actual),
      turnosPendientes(c, desde, hasta),
      diasSinAbrir(c, desde, hasta),
    ]),
  );
  const [cierres, pendientes, sinAbrir] = datos;
  const filas = filasDeCaja(cierres, pendientes, sinAbrir);
  const pagina = paginaDe(filas, periodos.pagina);
  const diferencias = diferenciasDelGrafico(cierres, periodos.actual);
  return (
    <EscenaDeReporte titulo="Caja" icono={Banknote} ruta={RUTA} periodos={periodos} hoy={hoy}>
      {filas.length === 0 ? (
        <SinDatos>No hay cierres en este período.</SinDatos>
      ) : (
        <Grilla>
          <Diferencias diferencias={diferencias} />
          <CierresPorDia pagina={pagina} periodos={periodos} />
          <PorEmpleado cierres={cierres} />
        </Grilla>
      )}
    </EscenaDeReporte>
  );
}
