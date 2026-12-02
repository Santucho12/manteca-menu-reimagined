import { BarChart3, Receipt, Scale } from 'lucide-react';
import type { Metadata } from 'next';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso } from '@/components/bento/Pildoras';
import { Ademas, AvisosDeConfianza, LaCuenta } from '@/components/reportes/CuentaDelDueno';
import { DiaPorDiaDelDueno } from '@/components/reportes/DiaPorDiaDelDueno';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { GraficoPorMes } from '@/components/reportes/GraficoPorMes';
import { BloqueDeReporte } from '@/components/reportes/Partes';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { escalaDe } from '@/lib/reportes/agrupar';
import { balanceDelDueno, type BalanceDelDueno } from '@/lib/reportes/balance';
import { leerElBalance } from '@/lib/reportes/lecturasDelBalance';
import {
  periodosDelReporte,
  type ParametrosDeReporte,
  type PeriodosDelReporte,
} from '@/lib/reportes/periodos';

export const metadata: Metadata = { title: 'Balance' };

const RUTA = '/admin/reportes/resultado';

// Balance contesta lo que quiere saber el dueño (Santiago, 2026-11-29, pedido 163): la cuenta, en
// qué se fue cada $100, lo retirado, lo que se debe, lo que faltó, si los números son reales,
// cada día y cómo viene mes a mes.

/** Mes a mes siempre: los últimos seis meses hasta el del período. */
function MesAMes({ meses, hoy }: { meses: BalanceDelDueno['meses']; hoy: string }) {
  return (
    <BloqueDeReporte
      titulo="Mes a mes"
      nota="Los últimos seis meses hasta el del período: ventas, gastos y lo que quedó."
      icono={BarChart3}
      tono="azul"
    >
      <div className="px-4 pb-4">
        <GraficoPorMes datos={meses} mesEnCurso={hoy.slice(0, 7)} />
      </div>
    </BloqueDeReporte>
  );
}

type PropsDelContenido = { b: BalanceDelDueno; periodos: PeriodosDelReporte; hoy: string };

function Contenido({ b, periodos, hoy }: PropsDelContenido) {
  return (
    <div className="space-y-4">
      {b.cuenta.teQuedoCentavos === null ? (
        <Aviso tono="naranja" icono={Scale}>
          Sin gastos cargados en el período: el balance no se calcula.
        </Aviso>
      ) : null}
      <AvisosDeConfianza avisos={b.avisos} periodos={periodos} />
      <Grilla>
        <LaCuenta cuenta={b.cuenta} tramos={b.tramos} />
        <Ademas ademas={b.ademas} periodos={periodos} />
        {b.meses.length ? <MesAMes meses={b.meses} hoy={hoy} /> : null}
        <DiaPorDiaDelDueno
          filas={b.dias}
          porMes={escalaDe(periodos.actual) === 'mes'}
          ruta={RUTA}
          periodos={periodos}
        />
      </Grilla>
    </div>
  );
}

export default async function ReporteDeBalance({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('admin', (c) => leerElBalance(c, periodos.actual, hoy));
  const b = balanceDelDueno(datos, periodos.actual, hoy);
  return (
    <EscenaDeReporte titulo="Balance" icono={Receipt} ruta={RUTA} periodos={periodos} hoy={hoy}>
      {b.vacio ? (
        <SinDatos>No hay ventas ni gastos en este período.</SinDatos>
      ) : (
        <Contenido b={b} periodos={periodos} hoy={hoy} />
      )}
    </EscenaDeReporte>
  );
}
