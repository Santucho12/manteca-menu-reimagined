import type { Metadata } from 'next';
import {
  Calculator,
  CircleAlert,
  Percent,
  CookingPot,
  SlidersHorizontal,
  TriangleAlert,
} from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Buscador } from '@/components/bento/Buscador';
import { Cifra } from '@/components/bento/Cifra';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { textoDelPorcentaje } from '@/lib/costos/calculo';
import { listarCostos } from '@/lib/costos/consultas';
import { filtrarCostos, type FiltroDeCostos, type FiltrosDeCostos } from '@/lib/costos/lista';
import { filtrosDeCostos, vacioDeCostos, type ParametrosDeCostos } from '@/lib/costos/pantalla';
import { cifrasDeCostos, type CifrasDeCostos } from '@/lib/costos/tablero';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { TablaDeCostos } from './TablaDeCostos';

export const metadata: Metadata = { title: 'Costos' };

const FILTROS: [FiltroDeCostos, string][] = [
  ['todos', 'Todos'],
  ['debajo', 'Debajo del mínimo'],
  ['sin_costo', 'Sin costo'],
];

function Cifras({ cifras }: { cifras: CifrasDeCostos }) {
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="Recargo promedio"
        valor={cifras.promedio === null ? '—' : textoDelPorcentaje(cifras.promedio)}
        nota="De lo que cobrás, lo que te queda después del costo"
        icono={Percent}
        tono="bien"
      />
      <Cifra
        etiqueta="Debajo del mínimo"
        valor={String(cifras.debajo)}
        nota={cifras.debajo === 1 ? 'Producto' : 'Productos'}
        icono={TriangleAlert}
        tono={cifras.debajo > 0 ? 'mal' : 'apagado'}
      />
      <Cifra
        etiqueta="Sin costo"
        valor={String(cifras.sinCosto)}
        nota="Falta la receta, la medida o un precio"
        icono={CircleAlert}
        tono={cifras.sinCosto > 0 ? 'naranja' : 'apagado'}
      />
    </>
  );
}

const OPCIONES = FILTROS.map(([filtro, texto]) => ({
  valor: filtro === 'todos' ? '' : filtro,
  texto: filtro === 'todos' ? 'Todos los productos' : texto,
}));

/** Arriba el buscador; abajo, qué productos se ven, en un desplegable (pedido 133). */
function FiltrosDeLaLista({ filtros }: { filtros: FiltrosDeCostos }) {
  return (
    <div className="flex flex-wrap items-center gap-2 px-6 pb-4 md:px-7">
      <Buscador
        etiqueta="Buscar por producto o categoría"
        ruta="/admin/costos"
        filtros={filtros.filtro === 'todos' ? {} : { filtro: filtros.filtro }}
        valor={filtros.q}
      />
      <Filtros accion="/admin/costos" ocultos={filtros.q ? { q: filtros.q } : {}}>
        <PildoraDeSeleccion
          name="filtro"
          etiqueta="Filtrar"
          opciones={OPCIONES}
          valor={filtros.filtro === 'todos' ? '' : filtros.filtro}
        />
      </Filtros>
    </div>
  );
}

export default async function Costos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeCostos>;
}) {
  const filtros = filtrosDeCostos(await searchParams);
  // Los números de arriba cuentan todo; la tabla muestra lo filtrado y lo buscado.
  const { datos: todas } = await exigirPaginaYLeer('admin', (c) =>
    listarCostos(c, { filtro: 'todos', q: '' }),
  );
  const filas = filtrarCostos(todas, filtros);
  const vacio = vacioDeCostos(filtros.filtro, filtros.q);
  return (
    <Escena
      titulo="Costos"
      subtitulo="Cuánto te cuesta cada producto y cuánto te deja con el precio del menú."
      icono={Calculator}
      acciones={
        <>
          <BotonEnlace href="/admin/costos/preparaciones" icono={CookingPot}>
            Preparaciones
          </BotonEnlace>
          <BotonEnlace href="/admin/costos/ajustes" icono={SlidersHorizontal}>
            Recargos y packaging
          </BotonEnlace>
        </>
      }
      ayuda="costos"
    >
      <Grilla>
        <Cifras cifras={cifrasDeCostos(todas)} />
        <Bloque
          lleno
          titulo="Productos"
          nota="Por categoría, como en el menú. Tocá uno para cargar o cambiar su receta."
          icono={Calculator}
          tono="violeta"
          accion={<Chip tono="violeta">{cantidadDeResultados(filas.length)}</Chip>}
        >
          <FiltrosDeLaLista filtros={filtros} />
          {filas.length === 0 ? (
            <div className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center md:mx-7">
              <p className="font-display text-base font-bold text-slate-900">{vacio.titulo}</p>
              <p className="mt-1 text-sm text-slate-500">{vacio.texto}</p>
            </div>
          ) : (
            <TablaDeCostos filas={filas} />
          )}
        </Bloque>
      </Grilla>
    </Escena>
  );
}
