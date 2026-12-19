import type { Metadata } from 'next';
import { CalendarClock, CheckCircle2, Hourglass, PieChart, Plus, Tags, Wallet } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Buscador } from '@/components/bento/Buscador';
import { Cifra } from '@/components/bento/Cifra';
import { Desplegable } from '@/components/bento/Desplegable';
import { Escena } from '@/components/bento/Escena';
import { Paginado } from '@/components/bento/Filas';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { puedeEntrar } from '@/lib/acceso/estados';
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
import { pagosPendientes, quitadosRecientes, vencimientosTomados } from '@/lib/gastos/pagos';
import {
  enlaceDeGastos,
  filtrosDeGastos,
  loQueConservaLaBusqueda,
  type FiltrosDeGastos,
  type ParametrosDeGastos,
  type TipoDeGasto,
} from '@/lib/gastos/pantalla';
import { gastosYNotas, type ResumenDeCategoria } from '@/lib/gastos/porCategoria';
import { resumenPorCategoria } from '@/lib/gastos/resumenPorCategoria';
import {
  etiquetaDelPagado,
  proximosDelTablero,
  tonoDeLoQueFalta,
  totalDelResumen,
  vistasDePorPagar,
  type ProximosDelTablero,
} from '@/lib/gastos/tablero';
import { VISIBLES_EN_LAS_TABLAS } from '@/lib/panel/desplegable';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { formatearPesos } from '@/lib/plata';
import type { Cliente } from '@/lib/supabase/cliente';
import { cantidadDePaginas, unValor } from '@/lib/usuarios/presentacion';
import { BotonDeCategorias } from './Categorias';
import { FiltrosDePagados, MesConFlechas, TablaDePagados } from './Pagados';
import { ListaParaClasificar } from './ListaParaClasificar';
import { PorCategoria } from './PorCategoria';
import { ProximosPagos } from './Proximos';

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
    quitadosRecientes(cliente, hoy),
  ]);

async function datosDeGastos(parametros: ParametrosDeGastos, hoy: string) {
  const filtros = filtrosDeGastos(parametros, hoy);
  const leer = (cliente: Cliente) => leerGastos(cliente, filtros, hoy);
  const { cliente, estado, datos } = await exigirPaginaYLeer('encargado', leer);
  // Lo vencido aparece al abrir, sin esperar al proceso de la madrugada.
  const generados = await generarAlAbrir(estado, hoy);
  const listas = await listasAlDia(generados, datos, () => leer(cliente));
  return { filtros, listas, conAjustes: puedeEntrar(estado, 'admin') };
}

const vencidosEnTexto = (n: number) => (n === 1 ? '1 vencido' : `${n} vencidos`);

type PropsDeCifras = {
  resumen: ResumenDeCategoria[];
  proximos: ProximosDelTablero;
  mes: string;
  tipo: TipoDeGasto | null;
};

/** Lo pagado en el mes, lo que falta pagar y lo que viene. */
function Cifras({ resumen, proximos, mes, tipo }: PropsDeCifras) {
  const pagado = totalDelResumen(resumen);
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta={etiquetaDelPagado(mes, tipo)}
        valor={formatearPesos(pagado.totalCentavos)}
        nota={gastosYNotas(pagado)}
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
      // En rojo: gastos que esperan que se haga algo (pedido 178).
      tono="mal"
      accion={<Chip tono="mal">{gastos.length}</Chip>}
    >
      <ListaParaClasificar gastos={gastos} categorias={categorias} proveedores={proveedores} />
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
  const vacioDelMes = conFiltros
    ? 'No hay gastos que coincidan con los filtros.'
    : `No hay gastos en ${nombreDelMes(filtros.mes)}.`;
  // Mientras se busca, la lista mira todos los meses (pedido 173).
  const vacio = filtros.busqueda
    ? `No hay gastos que coincidan con «${filtros.busqueda}».`
    : vacioDelMes;
  const elMes = filtros.busqueda ? (
    <span className="text-sm font-semibold text-white/90">En todos los meses</span>
  ) : (
    <MesConFlechas filtros={filtros} hoy={hoy} />
  );
  return (
    <Bloque
      lleno
      titulo="Pagados"
      nota="Tocá uno para verlo, corregirlo o anularlo."
      icono={CheckCircle2}
      tono="bien"
      // En verde, como lo pagado: se distingue de Próximos pagos (pedido 198).
      franja="bien"
      // En el celular el mes va debajo del título: al lado le dejaba al texto un hilo de ancho.
      accion={<div className="hidden md:block">{elMes}</div>}
      bajoElTitulo={
        <>
          <div className="px-6 pb-3 md:hidden">{elMes}</div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-4 md:px-7">
            <Buscador
              etiqueta="Buscar un gasto"
              ruta="/admin/gastos"
              filtros={loQueConservaLaBusqueda(filtros, hoy)}
              valor={filtros.busqueda}
            />
            <FiltrosDePagados filtros={filtros} hoy={hoy} categorias={categorias} />
            <p className="text-sm text-white/90">
              {cantidadDeResultados(lista.total)} ·{' '}
              <span className="font-semibold tabular-nums text-white">
                {formatearPesos(lista.totalCentavos)}
              </span>
            </p>
          </div>
        </>
      }
    >
      {/* Las primeras 8 de la página; Ver más despliega el resto y recién ahí aparecen las páginas.
          Desde la página 2 se llega paginando: arranca abierta (pedido 176). */}
      <Desplegable
        visibles={VISIBLES_EN_LAS_TABLAS}
        total={lista.filas.length}
        abiertoAlInicio={lista.pagina > 1}
        corto={
          <TablaDePagados filas={lista.filas.slice(0, VISIBLES_EN_LAS_TABLAS)} vacio={vacio} />
        }
        completo={<TablaDePagados filas={lista.filas} vacio={vacio} />}
        pie={
          <div className="px-6 pb-4 pt-3 md:px-7">
            <Paginado
              pagina={lista.pagina}
              ultima={cantidadDePaginas(lista.total)}
              enlaceA={(pagina) => enlaceDeGastos({ ...filtros, pagina }, hoy)}
            />
          </div>
        }
      />
    </Bloque>
  );
}

type CategoriasDelBoton = Parameters<typeof BotonDeCategorias>[0]['categorias'];

// Las categorías son un ajuste del sistema: solo del admin (pedido 231).
const Acciones = ({ categorias }: { categorias: CategoriasDelBoton | null }) => (
  <>
    {categorias ? <BotonDeCategorias categorias={categorias} /> : null}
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
  const { filtros, listas, conAjustes } = await datosDeGastos(parametros, hoy);
  const [
    lista,
    opciones,
    recurrentes,
    pendientes,
    categorias,
    porPagar,
    tomados,
    resumen,
    quitados,
  ] = listas;
  const proximos = proximosDelTablero({ recurrentes, porPagar, tomados, hoy });
  const vistas = vistasDePorPagar({
    recurrentes,
    porPagar,
    quitados,
    tomados,
    hoy,
  });
  return (
    <Escena
      titulo="Gastos"
      subtitulo="Lo que pagaste, lo que viene y lo que se carga solo."
      icono={Wallet}
      acciones={<Acciones categorias={conAjustes ? categorias : null} />}
      ayuda="gastos"
    >
      <Grilla>
        <Cifras resumen={resumen} proximos={proximos} mes={filtros.mes} tipo={filtros.tipo} />
        <ParaClasificar gastos={pendientes.gastos} {...opciones} />
        <Bloque
          lleno
          titulo="Próximos pagos"
          nota="Lo que vence en 30 días, todos tus gastos fijos o lo demás por pagar."
          icono={CalendarClock}
          tono="naranja"
        >
          <ProximosPagos vistas={vistas} hoy={hoy} pagar={unValor(parametros.pagar)} />
        </Bloque>
        <Pagados lista={lista} filtros={filtros} hoy={hoy} categorias={opciones.categorias} />
        <Bloque
          titulo="Por categoría"
          nota={`En ${nombreDelMes(filtros.mes)}`}
          icono={PieChart}
          tono="violeta"
        >
          <PorCategoria resumen={resumen} filtros={filtros} />
        </Bloque>
      </Grilla>
    </Escena>
  );
}
