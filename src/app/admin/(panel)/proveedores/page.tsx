import type { Metadata } from 'next';
import { Archive, Plus, ReceiptText, Truck, Wallet, Hourglass, Users } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Buscador } from '@/components/bento/Buscador';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Paginado } from '@/components/bento/Filas';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { nombreDelMes } from '@/lib/gastos/meses';
import { pagadoPorProveedor, porPagarPorProveedor } from '@/lib/gastos/proveedores';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { formatearPesos } from '@/lib/plata';
import { insumosParaElegir, type InsumoParaElegir } from '@/lib/materia-prima/consultas';
import { listarProveedores, type FiltrosDeProveedores } from '@/lib/proveedores/consultas';
import {
  enlaceDeProveedores,
  filasConPagado,
  filtrosDeProveedores,
  totalesDeProveedores,
  type ParametrosDeProveedores,
} from '@/lib/proveedores/pantalla';
import { cantidadDePaginas } from '@/lib/usuarios/presentacion';
import { TablaDeProveedores } from './TablaDeProveedores';

export const metadata: Metadata = { title: 'Proveedores' };

type Totales = ReturnType<typeof totalesDeProveedores>;

/** Lo pagado a todos en el mes, lo que se les debe y a cuántos. */
function Cifras({ totales, mes, cantidad }: { totales: Totales; mes: string; cantidad: number }) {
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta={`Pagado en ${nombreDelMes(mes)}`}
        valor={formatearPesos(totales.pagadoCentavos)}
        nota="A todos los proveedores"
        icono={Wallet}
        tono="violeta"
      />
      <Cifra
        etiqueta="Por pagar"
        valor={formatearPesos(totales.porPagarCentavos)}
        nota={totales.conDeuda === 1 ? 'A 1 proveedor' : `A ${totales.conDeuda} proveedores`}
        icono={Hourglass}
        tono={totales.porPagarCentavos > 0 ? 'naranja' : 'apagado'}
      />
      <Cifra
        etiqueta="Proveedores"
        valor={String(cantidad)}
        nota="En esta lista"
        icono={Users}
        tono="azul"
      />
    </>
  );
}

type PropsDeLaBarra = { filtros: FiltrosDeProveedores; insumos: InsumoParaElegir[] };

/** Buscar por nombre, filtrar por materia prima (Santiago, 2026-11-24) y ver los desactivados. */
function Barra({ filtros, insumos }: PropsDeLaBarra) {
  const conservados: Record<string, string> = {};
  if (filtros.desactivados) conservados.desactivados = '1';
  if (filtros.insumo) conservados.insumo = filtros.insumo;
  const ocultos: Record<string, string> = filtros.busqueda ? { q: filtros.busqueda } : {};
  if (filtros.desactivados) ocultos.desactivados = '1';
  const otros = enlaceDeProveedores({ ...filtros, desactivados: !filtros.desactivados, pagina: 1 });
  return (
    <div className="flex flex-wrap items-center gap-2 px-6 pb-4 md:px-7">
      <Buscador
        etiqueta="Buscar por nombre"
        ruta="/admin/proveedores"
        filtros={conservados}
        valor={filtros.busqueda}
      />
      <Filtros accion="/admin/proveedores" ocultos={ocultos}>
        <PildoraDeSeleccion
          name="insumo"
          etiqueta="Materia prima"
          valor={filtros.insumo ?? ''}
          opciones={[
            { valor: '', texto: 'Toda la materia prima' },
            ...insumos.map((i) => ({ valor: i.id, texto: i.nombre })),
          ]}
        />
      </Filtros>
      <BotonEnlace href={otros} tamano="chico" icono={Archive}>
        {filtros.desactivados ? 'Ver activos' : 'Ver desactivados'}
      </BotonEnlace>
    </div>
  );
}

export default async function Proveedores({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeProveedores>;
}) {
  const filtros = filtrosDeProveedores(await searchParams);
  const hoy = diaEnArgentina(new Date());
  const { datos } = await exigirPaginaYLeer('encargado', (cliente) =>
    Promise.all([
      listarProveedores(cliente, filtros),
      pagadoPorProveedor(cliente, hoy),
      porPagarPorProveedor(cliente),
      insumosParaElegir(cliente, filtros.insumo),
    ]),
  );
  const [lista, pagado, porPagar, insumos] = datos;
  return (
    <Escena
      titulo={filtros.desactivados ? 'Proveedores desactivados' : 'Proveedores'}
      subtitulo="A quién le comprás, cómo contactarlo, cuánto le pagaste y cuánto le debés."
      icono={Truck}
      acciones={
        <>
          <BotonEnlace href="/admin/proveedores/notas-de-credito" icono={ReceiptText}>
            Notas de crédito
          </BotonEnlace>
          <BotonEnlace href="/admin/proveedores/nuevo" estilo="principal" icono={Plus}>
            Nuevo proveedor
          </BotonEnlace>
        </>
      }
      ayuda="proveedores"
    >
      <Grilla>
        <Cifras
          totales={totalesDeProveedores(pagado, porPagar)}
          mes={hoy.slice(0, 7)}
          cantidad={lista.total}
        />
        <Bloque
          lleno
          titulo={filtros.desactivados ? 'Desactivados' : 'Tus proveedores'}
          nota="Tocá uno para ver su ficha y lo que le pagaste."
          icono={Truck}
          tono="violeta"
          accion={<Chip tono="violeta">{cantidadDeResultados(lista.total)}</Chip>}
        >
          <Barra filtros={filtros} insumos={insumos} />
          <TablaDeProveedores
            filas={filasConPagado(lista.filas, pagado, porPagar)}
            filtros={filtros}
          />
          <div className="px-6 pb-4 pt-3 md:px-7">
            <Paginado
              pagina={lista.pagina}
              ultima={cantidadDePaginas(lista.total)}
              enlaceA={(pagina) => enlaceDeProveedores({ ...filtros, pagina })}
            />
          </div>
        </Bloque>
      </Grilla>
    </Escena>
  );
}
