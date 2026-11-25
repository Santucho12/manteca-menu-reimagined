import type { Metadata } from 'next';
import { Archive, Package, Plus } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Buscador } from '@/components/bento/Buscador';
import { Escena } from '@/components/bento/Escena';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { Paginado } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import {
  listarInsumos,
  proveedoresParaElegir,
  type FiltrosDeInsumos,
  type ProveedorParaElegir,
} from '@/lib/materia-prima/consultas';
import {
  enlaceDeInsumos,
  filtrosDeInsumos,
  type ParametrosDeInsumos,
} from '@/lib/materia-prima/pantalla';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { cantidadDePaginas } from '@/lib/usuarios/presentacion';
import { TablaDeInsumos } from './TablaDeInsumos';

export const metadata: Metadata = { title: 'Materia prima' };

type PropsDeLaBarra = { filtros: FiltrosDeInsumos; proveedores: ProveedorParaElegir[] };

/** Buscar por nombre, filtrar por proveedor (Santiago, 2026-11-24) y ver los desactivados. */
function Barra({ filtros, proveedores }: PropsDeLaBarra) {
  const conservados: Record<string, string> = {};
  if (filtros.desactivados) conservados.desactivados = '1';
  if (filtros.proveedor) conservados.proveedor = filtros.proveedor;
  const ocultos: Record<string, string> = filtros.busqueda ? { q: filtros.busqueda } : {};
  if (filtros.desactivados) ocultos.desactivados = '1';
  const otros = enlaceDeInsumos({ ...filtros, desactivados: !filtros.desactivados, pagina: 1 });
  return (
    <div className="flex flex-wrap items-center gap-2 px-6 pb-4 md:px-7">
      <Buscador
        etiqueta="Buscar por nombre"
        ruta="/admin/materia-prima"
        filtros={conservados}
        valor={filtros.busqueda}
      />
      <Filtros accion="/admin/materia-prima" ocultos={ocultos}>
        <PildoraDeSeleccion
          name="proveedor"
          etiqueta="Proveedor"
          valor={filtros.proveedor ?? ''}
          opciones={[
            { valor: '', texto: 'Todos los proveedores' },
            ...proveedores.map((p) => ({ valor: p.id, texto: p.nombre })),
          ]}
        />
      </Filtros>
      <BotonEnlace href={otros} tamano="chico" icono={Archive}>
        {filtros.desactivados ? 'Ver activos' : 'Ver desactivados'}
      </BotonEnlace>
    </div>
  );
}

export default async function MateriaPrima({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeInsumos>;
}) {
  const filtros = filtrosDeInsumos(await searchParams);
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([listarInsumos(c, filtros), proveedoresParaElegir(c, filtros.proveedor)]),
  );
  const [lista, proveedores] = datos;
  return (
    <Escena
      titulo={filtros.desactivados ? 'Insumos desactivados' : 'Materia prima'}
      subtitulo="Los insumos que usás, lo que cuesta cada uno hoy y cómo se compra."
      icono={Package}
      acciones={
        <BotonEnlace href="/admin/materia-prima/nuevo" estilo="principal" icono={Plus}>
          Nuevo insumo
        </BotonEnlace>
      }
      ayuda="materia-prima"
    >
      <Bloque
        lleno
        titulo={filtros.desactivados ? 'Desactivados' : 'Insumos'}
        nota="Tocá uno para ver cómo se compra y en qué recetas está."
        icono={Package}
        tono="naranja"
        accion={<Chip tono="naranja">{cantidadDeResultados(lista.total)}</Chip>}
      >
        <Barra filtros={filtros} proveedores={proveedores} />
        <TablaDeInsumos filas={lista.filas} filtros={filtros} />
        <div className="px-6 pb-4 pt-3 md:px-7">
          <Paginado
            pagina={lista.pagina}
            ultima={cantidadDePaginas(lista.total)}
            enlaceA={(pagina) => enlaceDeInsumos({ ...filtros, pagina })}
          />
        </div>
      </Bloque>
    </Escena>
  );
}
