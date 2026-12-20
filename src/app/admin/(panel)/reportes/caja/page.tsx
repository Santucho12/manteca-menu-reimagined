import { Banknote, BarChart3, Table2 } from 'lucide-react';
import type { Metadata } from 'next';
import { Fila } from '@/components/bento/Filas';
import { Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import {
  CajaPorTurno,
  CifrasDeCaja,
  PersonaConInicial,
  PorPersona,
} from '@/components/reportes/CajaYEquipo';
import { colorDeLaDiferencia } from '@/lib/reportes/coloresDeCaja';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { GraficoDeBarras } from '@/components/reportes/Graficos';
import { BloqueDeReporte, PaginasDeReporte } from '@/components/reportes/Partes';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { turnosPendientes } from '@/lib/caja/consultasDeTurnos';
import { diasSinAbrir } from '@/lib/caja/sinAbrir';
import { nombreDelTurno } from '@/lib/caja/turnos';
import { diaEnArgentina } from '@/lib/fechas';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import {
  cajaPorPersona,
  diferenciasDelGrafico,
  enlaceDeLaFila,
  filasDeCaja,
  MAXIMO_DE_DIFERENCIAS,
  textosDelCierre,
  type FilaDeCaja,
} from '@/lib/reportes/caja';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { cierresDelPeriodo, ventasPorPersona } from '@/lib/reportes/consultas';
import { paginaDe } from '@/lib/reportes/paginas';
import {
  periodosDelReporte,
  type ParametrosDeReporte,
  type Periodo,
} from '@/lib/reportes/periodos';
import { filasPorPersona } from '@/lib/reportes/personas';
import type { Cliente } from '@/lib/supabase/cliente';

export const metadata: Metadata = { title: 'Caja y equipo' };

const RUTA = '/admin/reportes/caja';

// Cierra en verde; con diferencia en rojo, una etiqueta por medio: juntas no entraban en la
// tarjeta del celular (pedido 238). Sin cierre o sin abrir, en gris.
function Diferencia({ fila }: { fila: FilaDeCaja }) {
  if (!fila.cierre) return <Chip>{fila.noAbrio ? 'No abrió' : 'Sin cierre'}</Chip>;
  const c = fila.cierre;
  return (
    <span className="inline-flex flex-wrap justify-center gap-1.5">
      {textosDelCierre(c).map((texto) => (
        <Chip key={texto} tono={c.estado === 'cierra' ? 'bien' : 'mal'}>
          {texto}
        </Chip>
      ))}
    </span>
  );
}

const COLUMNAS: Columna<FilaDeCaja>[] = [
  {
    titulo: 'Día',
    celda: (f) => <span className="tabular-nums">{fechaParaMostrar(f.fecha)}</span>,
  },
  { titulo: 'Turno', celda: (f) => (f.turno ? nombreDelTurno(f.turno) : '—') },
  {
    titulo: 'Cargó',
    celda: (f) => (f.cierre ? <PersonaConInicial nombre={f.cierre.persona} /> : '—'),
  },
  {
    titulo: 'Declarado',
    celda: (f) =>
      f.cierre ? (
        <span className="tabular-nums">{formatearPesos(f.cierre.declaradoCentavos)}</span>
      ) : (
        '—'
      ),
  },
  // Lo que se sacó de la caja en el turno: el dueño lo sigue día por día (pedido 163).
  {
    titulo: 'Retiros',
    celda: (f) =>
      f.cierre ? (
        <span className="tabular-nums">{formatearPesos(f.cierre.retirosCentavos)}</span>
      ) : (
        '—'
      ),
  },
  { titulo: 'Diferencia', ancho: 'minmax(0,2fr)', celda: (f) => <Diferencia fila={f} /> },
];

function DondeNoCierra({ diferencias }: { diferencias: ReturnType<typeof diferenciasDelGrafico> }) {
  return (
    <BloqueDeReporte
      titulo="Dónde no cierra"
      nota={`Cada medio que pasa la tolerancia en cada cierre; si son muchos, los ${MAXIMO_DE_DIFERENCIAS} más grandes. En rojo lo que faltó; en naranja lo que sobró.`}
      icono={BarChart3}
      tono="mal"
    >
      {diferencias.length === 0 ? (
        <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 md:mx-7">
          Todos los cierres cerraron, dentro de la tolerancia.
        </p>
      ) : (
        <GraficoDeBarras
          datos={diferencias}
          etiqueta="Gráfico de dónde no cierra"
          color={COLOR_DE_REPORTE.caja}
          colores={diferencias.map((d) => colorDeLaDiferencia(d.montoCentavos))}
          limite={diferencias.length}
          altoDeBarra={44}
          anchoDeEtiquetas={190}
          conCero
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
      nota="Del más nuevo al más viejo, con los turnos sin cierre. Tocá un cierre para ver su detalle."
      icono={Table2}
      tono="azul"
    >
      <Tabla
        etiqueta="Cierres por día"
        filas={pagina.filas}
        clave={(f) => `${f.fecha}-${f.turno ?? 0}`}
        columnas={COLUMNAS}
        enlace={enlaceDeLaFila}
        tarjeta={(f) => (
          <Fila
            href={enlaceDeLaFila(f)}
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

const leer = (c: Cliente, p: Periodo) =>
  Promise.all([
    cierresDelPeriodo(c, p),
    turnosPendientes(c, p.desde, p.hasta),
    diasSinAbrir(c, p.desde, p.hasta),
    ventasPorPersona(c, p),
  ]);

export default async function ReporteDeCajaYEquipo({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('admin', (c) => leer(c, periodos.actual));
  const [cierres, pendientes, sinAbrir, ventas] = datos;
  const filas = filasDeCaja(cierres, pendientes, sinAbrir);
  const personas = filasPorPersona(ventas, cajaPorPersona(cierres));
  const vacio = filas.length === 0 && personas.length === 0;
  return (
    <EscenaDeReporte
      titulo="Caja y equipo"
      icono={Banknote}
      ruta={RUTA}
      periodos={periodos}
      hoy={hoy}
    >
      {vacio ? (
        <SinDatos>No hay cierres ni ventas en este período.</SinDatos>
      ) : (
        <Grilla>
          <CifrasDeCaja cierres={cierres} />
          <DondeNoCierra diferencias={diferenciasDelGrafico(cierres, periodos.actual)} />
          <CajaPorTurno cierres={cierres} />
          <PorPersona filas={personas} />
          <CierresPorDia pagina={paginaDe(filas, periodos.pagina)} periodos={periodos} />
        </Grilla>
      )}
    </EscenaDeReporte>
  );
}
