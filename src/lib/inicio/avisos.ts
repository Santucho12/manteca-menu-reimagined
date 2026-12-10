import { textoDeAyerSinCierre } from '../caja/turnos';
import { formatearPesos } from '../plata';
import { textoDePendientes } from '../usuarios/presentacion';
import { avisosDeMateriaPrima } from './avisosDeMateriaPrima';
import type { CasosDeMateriaPrima } from './casosDeMateriaPrima';
import { avisosDeMenu } from './avisosDeMenu';
import type { CasosDeMenu } from './casosDeMenu';
import { avisosDeRecetas } from './avisosDeRecetas';
import type { CasosDeRecetas } from './casosDeRecetas';
import { avisosDeProveedores } from './avisosDeProveedores';
import type { CasosDeProveedores } from './casosDeProveedores';
import { avisoDeFueraDeLoNormal, type FueraDeLoNormal } from './fueraDeLoNormal';
import type { PagosParaAvisar } from './pagos';
import { avisoDePreciosBajados, type PrecioBajado } from './preciosBajados';

export type ConFecha = { cantidad: number; desde: string | null; detalle?: string };
export type DatosDeAvisos = {
  conDiferencia: ConFecha;
  /** Los turnos de ayer con ventas y sin cierre; nulo si no falta ninguno. */
  ayerSinCierre: { fecha: string; turnos: number[] } | null;
  /** Cierres de la última semana con un medio que falta o sobra el umbral o más. */
  diferenciaGrande?: ConFecha & { umbralCentavos: number };
  /** Cierres de la última semana que arrancaron con otro fondo del que quedó. */
  fondoDistinto?: ConFecha;
  pendientes: number;
  sinClasificar: ConFecha & { categoriaId: string | null };
  /** Los productos con alguna presentacion debajo del margen minimo (Costos). */
  debajoDelMinimo?: number;
  materiaPrima?: CasosDeMateriaPrima;
  menu?: CasosDeMenu;
  /** Errores de carga en las recetas (pedido 141): suman en Costos. */
  recetas?: CasosDeRecetas;
  proveedores?: CasosDeProveedores;
  /** Sale de Próximos pagos de Gastos, que Inicio lee aparte de los avisos. */
  pagos?: PagosParaAvisar;
  /** Ventas de hoy con 30 % o más de descuento, y las editadas hoy (pedido 102). */
  descuentosGrandes?: number;
  editadasHoy?: number;
  /** Lo cobrado hoy por debajo del menú y las ventas de hoy fuera de lo normal (pedido 104). */
  preciosBajados?: PrecioBajado[];
  fueraDeLoNormal?: FueraDeLoNormal;
  /** Lo que cada aviso cuenta debajo, con datos reales; sin esto va una frase general. */
  detalles?: Partial<
    Record<'cierres' | 'grande' | 'pendientes' | 'gastos' | 'descuentos' | 'editadas', string>
  >;
};
/** seccion y cantidad: lo que el aviso suma al número de esa sección en el menú lateral. */
export type Aviso = {
  texto: string;
  enlace: string;
  /** Una línea que explica el aviso; la ventana de "Para atender" la muestra debajo. */
  detalle?: string;
  /** El nombre del botón de la ventana: lo que hay que hacer. */
  accion?: string;
  seccion?: string;
  cantidad?: number;
};

// '2026-09-20' -> '20/09'
const diaYMes = (dia: string) => dia.slice(5).split('-').reverse().join('/');
const elMasViejo = (desde: string | null) =>
  desde ? `El más viejo es del ${diaYMes(desde)}.` : undefined;

const enPlural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

// Los enlaces llevan la fecha mas vieja: las listas muestran por defecto solo el mes en curso.
function deCierres({ cantidad, desde }: ConFecha, detalle?: string): Aviso[] {
  if (cantidad === 0) return [];
  const que = enPlural(cantidad, 'cierre', 'cierres');
  return [
    {
      texto: `Hay ${cantidad} ${que} con diferencia en los últimos 7 días.`,
      enlace: `/admin/caja/control?estado=con_diferencia&desde=${desde}`,
      detalle: detalle ?? elMasViejo(desde),
      accion: 'Revisar cierre',
      seccion: 'caja',
      cantidad,
    },
  ];
}

// Los cierres con diferencia grande ya cuentan en el aviso de arriba: no suman otra vez al menú.
function deDiferenciaGrande(datos: DatosDeAvisos): Aviso[] {
  const grande = datos.diferenciaGrande;
  if (!grande || grande.cantidad === 0) return [];
  const que = enPlural(grande.cantidad, 'cierre', 'cierres');
  const desde = formatearPesos(grande.umbralCentavos).replace(',00', '');
  return [
    {
      texto: `Hay ${grande.cantidad} ${que} con una diferencia grande (de ${desde} o más).`,
      enlace: `/admin/caja/control?estado=con_diferencia&desde=${grande.desde}`,
      detalle: datos.detalles?.grande ?? elMasViejo(grande.desde),
      accion: 'Revisar cierre',
    },
  ];
}

// Bajar el fondo baja lo esperado y tapa un faltante: por eso se avisa.
function deFondoDistinto(fondo?: ConFecha): Aviso[] {
  if (!fondo || fondo.cantidad === 0) return [];
  const n = fondo.cantidad;
  const texto = enPlural(n, '1 cierre que arrancó', `${n} cierres que arrancaron`);
  return [
    {
      texto: `Hay ${texto} con otro fondo del que quedó.`,
      enlace: `/admin/caja/control?desde=${fondo.desde}`,
      detalle: fondo.detalle ?? elMasViejo(fondo.desde),
      accion: 'Revisar cierre',
      seccion: 'caja',
      cantidad: n,
    },
  ];
}

function deAyer(ayer: DatosDeAvisos['ayerSinCierre']): Aviso[] {
  const texto = ayer ? textoDeAyerSinCierre(ayer.turnos) : null;
  if (!ayer || !texto) return [];
  const enlace = `/admin/caja/control?desde=${ayer.fecha}&hasta=${ayer.fecha}`;
  return [{ texto, enlace, seccion: 'caja', cantidad: ayer.turnos.length }];
}

const dePendientes = (n: number, detalle?: string): Aviso[] =>
  n === 0
    ? []
    : [
        {
          texto: textoDePendientes(n),
          enlace: '/admin/usuarios?estado=pendientes',
          detalle: detalle ?? 'Asignale un rol para que pueda entrar.',
          accion: 'Asignar rol',
          seccion: 'usuarios',
          cantidad: n,
        },
      ];

// Gastos muestra arriba de todo los que esperan categoría, de cualquier mes, y al lado los
// próximos pagos de los fijos: los dos avisos llevan a la pantalla, sin filtros.
function deGastos({ cantidad, desde }: DatosDeAvisos['sinClasificar'], resumen?: string): Aviso[] {
  if (cantidad === 0) return [];
  const que = enPlural(cantidad, 'gasto', 'gastos');
  const texto = `Hay ${cantidad} ${que} sin clasificar.`;
  const detalle = resumen ?? elMasViejo(desde);
  const accion = 'Clasificar';
  return [{ texto, enlace: '/admin/gastos', detalle, accion, seccion: 'gastos', cantidad }];
}

// Un solo aviso con lo vencido y lo de la semana: la tarjeta de avisos tiene alto fijo.
function textoDePagos({ vencidos, estaSemana }: PagosParaAvisar): string {
  const semana = `Esta semana ${enPlural(estaSemana, 'vence 1 pago', `vencen ${estaSemana} pagos`)}.`;
  if (vencidos === 0) return semana;
  const vencido = `${vencidos} ${enPlural(vencidos, 'pago vencido', 'pagos vencidos')}`;
  if (estaSemana === 0) return `Tenés ${vencido}.`;
  return `Tenés ${vencido} y ${estaSemana} que ${enPlural(estaSemana, 'vence', 'vencen')} esta semana.`;
}

// Si en total es uno solo, Gastos abre su ventana de "Marcar como pago".
function dePagos(pagos?: PagosParaAvisar): Aviso[] {
  if (!pagos || pagos.vencidos + pagos.estaSemana === 0) return [];
  const pagar = pagos.unico ? `?pagar=${encodeURIComponent(pagos.unico)}` : '';
  const detalle = pagos.detalle ?? 'Están en Próximos pagos, en Gastos.';
  const accion = 'Ver pagos';
  const cantidad = pagos.vencidos + pagos.estaSemana;
  const texto = textoDePagos(pagos);
  return [{ texto, enlace: `/admin/gastos${pagar}`, detalle, accion, seccion: 'gastos', cantidad }];
}

function deCostos(cantidad = 0): Aviso[] {
  if (cantidad === 0) return [];
  const texto = enPlural(cantidad, '1 producto está', `${cantidad} productos están`);
  const detalle = 'Revisá su precio o su receta en Costos.';
  return [
    {
      texto: `${texto} debajo del recargo mínimo.`,
      enlace: '/admin/costos?filtro=debajo',
      detalle,
      accion: 'Ver costos',
      seccion: 'costos',
      cantidad,
    },
  ];
}

// Pedido 102: los descuentos de 30 % o más y las ventas editadas después de cobrarlas, del día.
const deVenta = (texto: string, detalle: string, cantidad: number): Aviso => ({
  texto,
  enlace: '/admin/ventas',
  detalle,
  accion: 'Ver ventas',
  seccion: 'ventas',
  cantidad,
});

function deVentas(datos: DatosDeAvisos): Aviso[] {
  const { descuentosGrandes: descuentos = 0, editadasHoy: editadas = 0, detalles } = datos;
  const avisos: Aviso[] = [];
  if (descuentos > 0) {
    const que = enPlural(descuentos, '1 descuento grande', `${descuentos} descuentos grandes`);
    avisos.push(
      deVenta(
        `Hoy hubo ${que} (30 % o más).`,
        detalles?.descuentos ?? 'Mirá en Ventas quién lo dio y por qué.',
        descuentos,
      ),
    );
  }
  if (editadas > 0) {
    const que = enPlural(editadas, 'se editó 1 venta', `se editaron ${editadas} ventas`);
    const detalle = detalles?.editadas ?? 'Cada edición deja su motivo en la venta.';
    avisos.push(deVenta(`Hoy ${que} después de cobrar.`, detalle, editadas));
  }
  return avisos;
}

/** Lo que requiere accion, en orden; cada aviso lleva a donde se resuelve. */
export function avisosDeInicio(datos: DatosDeAvisos): Aviso[] {
  return [
    ...deCierres(datos.conDiferencia, datos.detalles?.cierres),
    ...deDiferenciaGrande(datos),
    ...deFondoDistinto(datos.fondoDistinto),
    ...deAyer(datos.ayerSinCierre),
    ...dePendientes(datos.pendientes, datos.detalles?.pendientes),
    ...deGastos(datos.sinClasificar, datos.detalles?.gastos),
    ...dePagos(datos.pagos),
    ...deCostos(datos.debajoDelMinimo),
    ...deVentas(datos),
    ...avisoDePreciosBajados(datos.preciosBajados),
    ...avisoDeFueraDeLoNormal(datos.fueraDeLoNormal),
    ...avisosDeMateriaPrima(datos.materiaPrima),
    ...avisosDeMenu(datos.menu),
    ...avisosDeRecetas(datos.recetas),
    ...avisosDeProveedores(datos.proveedores),
  ];
}
