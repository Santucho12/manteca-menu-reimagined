'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatearPesos } from '@/lib/plata';
import type { PuntoDeLaSerie } from '@/lib/reportes/agrupar';
import { pesosCortos } from '@/lib/reportes/ejeCorto';
import { TOOLTIP_DE_BARRAS, TOOLTIP_DE_LINEAS } from './estiloDelTooltip';

const EJE = { stroke: '#94a3b8', fontSize: 11, fontWeight: 600 };
const pesos = (valor: unknown) => formatearPesos(Math.round(Number(valor)));
// Montos cortos en el eje ($4,5 M): el exacto está en la ventanita.
const pesosDelEje = (valor: unknown) => pesosCortos(Number(valor));

/** Lo de cada día o cada mes del período. */
export function GraficoDeLineas({ datos, color }: { datos: PuntoDeLaSerie[]; color: string }) {
  return (
    <figure aria-label="Gráfico del período" className="h-72 px-2 pb-2 md:px-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={datos} margin={{ left: 8, right: 20, top: 8 }}>
          <CartesianGrid stroke="#eef1f5" vertical={false} />
          <XAxis dataKey="etiqueta" {...EJE} tickLine={false} axisLine={false} />
          <YAxis
            tickFormatter={pesosDelEje}
            width={56}
            {...EJE}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip {...TOOLTIP_DE_LINEAS} formatter={pesos} />
          <Line
            name="Monto"
            dataKey="montoCentavos"
            stroke={color}
            strokeWidth={3}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

type PropsDeBarras = {
  datos: { nombre: string; montoCentavos: number }[];
  etiqueta?: string;
  /** Cuántas barras dibuja; por defecto, las diez primeras. */
  limite?: number;
  altoDeBarra?: number;
  color: string;
};

/** Las primeras barras, de mayor a menor, en el color del reporte. */
export function GraficoDeBarras({
  datos,
  etiqueta = 'Gráfico de los diez primeros',
  limite = 10,
  altoDeBarra = 34,
  color,
}: PropsDeBarras) {
  const primeros = datos.slice(0, limite);
  return (
    <figure
      aria-label={etiqueta}
      className="px-2 pb-2 md:px-4"
      style={{ height: 48 + primeros.length * altoDeBarra }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={primeros} layout="vertical" margin={{ left: 8, right: 24 }}>
          <CartesianGrid stroke="#eef1f5" horizontal={false} />
          <XAxis
            type="number"
            tickFormatter={pesosDelEje}
            {...EJE}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="nombre"
            width={130}
            {...EJE}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip {...TOOLTIP_DE_BARRAS} formatter={pesos} />
          <Bar
            name="Monto"
            dataKey="montoCentavos"
            fill={color}
            radius={[0, 8, 8, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
