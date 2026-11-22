import type { Metadata } from 'next';
import {
  CalendarClock,
  CheckCircle2,
  Hourglass,
  PieChart,
  Plus,
  Repeat,
  Tags,
  Wallet,
} from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Paginado } from '@/components/bento/Filas';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { listasAlDia } from '@/lib/gastos/alAbrir';
import {
  listarCategorias,
  listarGastos,
  listarRecurrentes,
  opcionesDeGasto,
  paraClasificar,
  type FilaParaClasificar as GastoParaClasificar,
  type ListaDeGastos,
  type Opcion,
  type OpcionDeCategoria,
} from '@/lib/gastos/consultas';
import { generarAlAbrir } from '@/lib/gastos/generacion';
import { nombreDelMes } from '@/lib/gastos/meses';
import { pagosPendientes, vencimientosTomados } from '@/lib/gastos/pagos';
import {
  enlaceDeGastos,
  filtrosDeGastos,
  type FiltrosDeGastos,
  type ParametrosDeGastos,
} from '@/lib/gastos/pantalla';
import type { ResumenDeCategoria } from '@/lib/gastos/porCategoria';
import { resumenPorCategoria } from '@/lib/gastos/resumenPorCategoria';
import {
  fijosDelTablero,
  proximosDelTablero,
  tonoDeLoQueFalta,
  totalDelResumen,
  type ProximosDelTablero,
} from '@/lib/gastos/tablero';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { formatearPesos } from '@/lib/plata';
import type { Cliente } from '@/lib/supabase/cliente';
import { cantidadDePaginas, unValor } from '@/lib/usuarios/presentacion';
import { BotonDeCategorias } from './Categorias';
import { TablaDeFijos } from './Fijos';
import { FiltrosDePagados, MesConFlechas, TablaDePagados } from './Pagados';
import { FilaParaClasificar } from './ParaClasificar';
import { PorCategoria } from './PorCategoria';
import { TablaDeProximos } from './Proximos';

export const metadata: Metadata = { title: 'Gastos' };

const leerGastos = (cliente: Cliente, filtros: FiltrosDeGastos, hoy: string) =>
  Promise.all([
    listarGastos(cliente, filtros),
    opcionesDeGasto(cliente),
    listarRecurrentes(cliente),
    paraClasificar(cliente),
    listarCategorias(cliente),
    pagosPendientes(cliente),
    vencimientosTomados(cliente, hoy),
    resumenPorCategoria(cliente, filtros),
  ]);

async function datosDeGastos(parametros: ParametrosDeGastos, hoy: string) {
  const filtros = filtrosDeGastos(parametros, hoy);
  const leer = (cliente: Cliente) => leerGastos(cliente, filtros, hoy);
  const { cliente, estado, datos } = await exigirPaginaYLeer('admin', leer);
  // Lo vencido aparece al abrir, sin esperar al proceso de la madrugada.
  const generados = await generarAlAbrir(estado, hoy);
  return { filtros, listas: await listasAlDia(generados, datos, () => leer(cliente)) };
}

const vencidosEnTexto = (n: number) => (n === 1 ? '1 vencido' : `${n} vencidos`);

type PropsDeCifras = {
  resumen: ResumenDeCategoria[];
  proximos: ProximosDelTablero;
  mes: string;
};

/** Lo pagado en el mes, lo que falta pagar y lo que viene. */
function Cifras({ resumen, proximos, mes }: PropsDeCifras) {
  const pagado = totalDelResumen(resumen);
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta={`Pagado en ${nombreDelMes(mes)}`}
        valor={formatearPesos(pagado.totalCentavos)}
        nota={pagado.cantidad === 1 ? '1 gasto' : `${pagado.cantidad} gastos`}
        icono={Wallet}
        tono="violeta"
      />
      <Cifra
        etiqueta="Falta pagar este mes"
        valor={formatearPesos(proximos.faltaEsteMesCentavos)}
        nota={proximos.vencidos ? vencidosEnTexto(proximos.vencidos) : 'Nada vencido'}
        icono={Hourglass}
        tono={tonoDeLoQueFalta(proximos.faltaEsteMesCentavos, proximos.vencidos)}
      />
      <Cifra
        etiqueta="Próximos 30 días"
        valor={formatearPesos(proximos.totalCentavos)}
        nota={proximos.items.length === 1 ? '1 pago' : `${proximos.items.length} pagos`}
        icono={CalendarClock}
        tono="naranja"
      />
    </>
  );
}

type PropsParaClasificar = {
  gastos: GastoParaClasificar[];
  categorias: OpcionDeCategoria[];
  proveedores: Opcion[];
};

/** Los gastos que anotó Caja en su cierre y todavía no tienen categoría, de cualquier mes. */
function ParaClasificar({ gastos, categorias, proveedores }: PropsParaClasificar) {
  if (gastos.length === 0) return null;
  return (
    <Bloque
      titulo="Para clasificar"
      nota="Se pagaron con la caja. Elegí la categoría de cada uno."
      icono={Tags}
      tono="naranja"
      accion={<Chip tono="naranja">{gastos.length}</Chip>}
    >
      <ul aria-label="Gastos para clasificar" className="space-y-2.5">
        {gastos.map((gasto) => (
          <FilaParaClasificar
            key={gasto.id}
            gasto={gasto}
            categorias={categorias}
            proveedores={proveedores}
          />
        ))}
      </ul>
    </Bloque>
  );
}

type PropsDePagados = {
  lista: ListaDeGastos;
  filtros: FiltrosDeGastos;
  hoy: string;
  categorias: OpcionDeCategoria[];
};

/** Lo pagado en el mes elegido, con sus filtros, su total y sus páginas. */
function Pagados({ lista, filtros, hoy, categorias }: PropsDePagados) {
  const conFiltros = filtros.tipo !== null || filtros.categoriaId !== null;
  const vacio = conFiltros
    ? 'No hay gastos que coincidan con los filtros.'
    : `No hay gastos en ${nombreDelMes(filtros.mes)}.`;
  return (
    <Bloque
      lleno
      titulo="Pagados"
      nota="Tocá uno para verlo, corregirlo o anularlo."
      icono={CheckCircle2}
      tono="bien"
      accion={<MesConFlechas filtros={filtros} hoy={hoy} />}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-4 md:px-7">
        <FiltrosDePagados filtros={filtros} hoy={hoy} categorias={categorias} />
        <p className="text-sm text-slate-500">
          {cantidadDeResultados(lista.total)} ·{' '}
          <span className="font-semibold tabular-nums text-slate-900">
            {formatearPesos(lista.totalCentavos)}
          </span>
        </p>
      </div>
      <TablaDePagados filas={lista.filas} vacio={vacio} />
      <div className="px-6 pb-4 pt-3 md:px-7">
        <Paginado
          pagina={lista.pagina}
          ultima={cantidadDePaginas(lista.total)}
          enlaceA={(pagina) => enlaceDeGastos({ ...filtros, pagina }, hoy)}
        />
      </div>
    </Bloque>
  );
}

const Acciones = ({
  categorias,
}: {
  categorias: Parameters<typeof BotonDeCategorias>[0]['categorias'];
}) => (
  <>
    <BotonDeCategorias categorias={categorias} />
    <BotonEnlace href="/admin/gastos/nuevo" estilo="principal" icono={Plus}>
      Cargar gasto
    </BotonEnlace>
  </>
);

export default async function Gastos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeGastos>;
}) {
  const hoy = diaEnArgentina(new Date());
  const parametros = await searchParams;
  const { filtros, listas } = await datosDeGastos(parametros, hoy);
  const [lista, opciones, recurrentes, pendientes, categorias, porPagar, tomados, resumen] = listas;
  const proximos = proximosDelTablero({ recurrentes, porPagar, tomados, hoy });
  return (
    <Escena
      titulo="Gastos"
      subtitulo="Lo que pagaste, lo que viene y lo que se carga solo."
      icono={Wallet}
      acciones={<Acciones categorias={categorias} />}
      ayuda="gastos"
    >
      <Grilla>
        <Cifras resumen={resumen} proximos={proximos} mes={filtros.mes} />
        <ParaClasificar gastos={pendientes.gastos} {...opciones} />
        <Bloque
          lleno
          titulo="Próximos pagos"
          nota="Lo vencido y lo que vence en los próximos 30 días."
          icono={CalendarClock}
          tono="naranja"
          accion={<Chip tono={proximos.vencidos ? 'mal' : 'naranja'}>{proximos.items.length}</Chip>}
        >
          <TablaDeProximos items={proximos.items} hoy={hoy} pagar={unValor(parametros.pagar)} />
        </Bloque>
        <Pagados lista={lista} filtros={filtros} hoy={hoy} categorias={opciones.categorias} />
        <Bloque
          ancho="tercio"
          className="md:col-span-6 xl:col-span-4"
          titulo="Por categoría"
          nota={`En ${nombreDelMes(filtros.mes)}`}
          icono={PieChart}
          tono="violeta"
        >
          <PorCategoria resumen={resumen} filtros={filtros} hoy={hoy} />
        </Bloque>
        <Bloque
          lleno
          ancho="dosTercios"
          titulo="Gastos fijos"
          nota="Se cargan solos cada vez que toca."
          icono={Repeat}
          tono="violeta"
          accion={<Chip tono="violeta">{`${proximos.activos} activos`}</Chip>}
        >
          <TablaDeFijos filas={fijosDelTablero(recurrentes, hoy, tomados)} />
        </Bloque>
      </Grilla>
    </Escena>
  );
}
