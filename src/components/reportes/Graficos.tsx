'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatearPesos } from '@/lib/plata';
import type { PuntoDeLaSerie } from '@/lib/reportes/agrupar';
import { lineasDelCartel } from '@/lib/reportes/cartel';
import type { Rebanada } from '@/lib/reportes/torta';
import { pesosCortos } from '@/lib/reportes/ejeCorto';
import { TOOLTIP, TOOLTIP_DE_BARRAS, TOOLTIP_DE_LINEAS } from './estiloDelTooltip';

const EJE = { stroke: '#94a3b8', fontSize: 11, fontWeight: 600 };
const pesos = (valor: unknown) => formatearPesos(Math.round(Number(valor)));
// Montos cortos en el eje ($4,5 M): el exacto está en la ventanita.
const pesosDelEje = (valor: unknown) => pesosCortos(Number(valor));

type PropsDelCartel = {
  active?: boolean;
  label?: string;
  payload?: { payload: PuntoDeLaSerie }[];
  color: string;
  conVentas: boolean;
};

/** El cartel del día o del mes: el monto en el color del gráfico y, en Ventas, cuántas hubo. */
function CartelDelPeriodo({ active, label, payload, color, conVentas }: PropsDelCartel) {
  const punto = payload?.[0]?.payload;
  if (!active || !punto) return null;
  const lineas = lineasDelCartel(punto, conVentas);
  if (lineas.length === 0) return null;
  return (
    <div style={TOOLTIP.contentStyle}>
      <p style={TOOLTIP.labelStyle}>{label}</p>
      {lineas.map((l) => (
        <p key={l.texto} style={{ ...TOOLTIP.itemStyle, color: l.destacada ? color : '#64748b' }}>
          {l.texto}
        </p>
      ))}
    </div>
  );
}

type PropsDeLineas = { datos: PuntoDeLaSerie[]; color: string; conVentas?: boolean };

/** Lo de cada día o cada mes del período. */
export function GraficoDeLineas({ datos, color, conVentas = false }: PropsDeLineas) {
  return (
    <figure aria-label="Gráfico del período" className="h-72 px-2 pb-2 md:px-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={datos} margin={{ left: 8, right: 20, top: 8 }}>
          <CartesianGrid stroke="#eef1f5" vertical={false} />
          {/* minTickGap: en el celular las fechas quedaban pegadas («01/1203/12»). */}
          <XAxis dataKey="etiqueta" {...EJE} minTickGap={16} tickLine={false} axisLine={false} />
          <YAxis
            tickFormatter={pesosDelEje}
            width={56}
            {...EJE}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={TOOLTIP_DE_LINEAS.cursor}
            content={<CartelDelPeriodo color={color} conVentas={conVentas} />}
          />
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
  /** Si viene, cada barra en su color, en orden (Los diez que más vendieron). */
  colores?: readonly string[];
  /** El ancho de los nombres de la izquierda, para que no se partan en dos líneas. */
  anchoDeEtiquetas?: number;
  /** Una línea en el cero, cuando hay barras para los dos lados (Dónde no cierra). */
  conCero?: boolean;
};

/** Las primeras barras, de mayor a menor, en el color del reporte o cada una en el suyo. */
export function GraficoDeBarras({
  datos,
  etiqueta = 'Gráfico de los diez primeros',
  limite = 10,
  altoDeBarra = 34,
  color,
  colores,
  anchoDeEtiquetas = 130,
  conCero = false,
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
            width={anchoDeEtiquetas}
            {...EJE}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip {...TOOLTIP_DE_BARRAS} formatter={pesos} />
          {conCero ? <ReferenceLine x={0} stroke="#cbd5e1" strokeWidth={2} /> : null}
          <Bar
            name="Monto"
            dataKey="montoCentavos"
            fill={color}
            radius={[0, 8, 8, 0]}
            isAnimationActive={false}
          >
            {colores
              ? primeros.map((d, i) => <Cell key={d.nombre} fill={colores[i % colores.length]} />)
              : null}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

type ItemDeTorta = { payload?: Rebanada };

const textoDeLaTajada = (valor: unknown, nombre: unknown, item: ItemDeTorta) => [
  `${pesos(valor)} · ${String(item.payload?.porcentaje ?? '').replace('.', ',')} %`,
  String(nombre),
];

/** Un total repartido en tajadas, como la torta de Gastos de Inicio; el cartel dice cuánto y qué parte. */
export function GraficoDeTorta({
  rebanadas,
  etiqueta,
}: {
  rebanadas: Rebanada[];
  etiqueta: string;
}) {
  return (
    <figure aria-label={etiqueta} className="mx-auto h-60 w-60 px-2 pb-2">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={rebanadas}
            dataKey="montoCentavos"
            nameKey="nombre"
            outerRadius="100%"
            stroke="#ffffff"
            // Con una sola tajada, el borde blanco quedaría como una raya del centro al borde.
            strokeWidth={rebanadas.length > 1 ? 2 : 0}
            isAnimationActive={false}
          >
            {rebanadas.map((r) => (
              <Cell key={r.clave} fill={r.color} />
            ))}
          </Pie>
          <Tooltip {...TOOLTIP} formatter={textoDeLaTajada} />
        </PieChart>
      </ResponsiveContainer>
    </figure>
  );
}
