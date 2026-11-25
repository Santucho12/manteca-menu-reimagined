import type { Metadata } from 'next';
import { Calculator, CircleAlert, Percent, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { textoDelPorcentaje } from '@/lib/costos/calculo';
import { listarCostos } from '@/lib/costos/consultas';
import type { FiltroDeCostos, FiltrosDeCostos } from '@/lib/costos/lista';
import {
  enlaceDeCostos,
  filtrosDeCostos,
  vacioDeCostos,
  type ParametrosDeCostos,
} from '@/lib/costos/pantalla';
import { cifrasDeCostos, type CifrasDeCostos } from '@/lib/costos/tablero';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { cn } from '@/lib/utils';
import { TablaDeCostos } from './TablaDeCostos';

export const metadata: Metadata = { title: 'Costos' };

const FILTROS: [FiltroDeCostos, string][] = [
  ['todos', 'Todos'],
  ['debajo', 'Debajo del mínimo'],
  ['sin_receta', 'Sin receta'],
];

function Cifras({ cifras }: { cifras: CifrasDeCostos }) {
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="Ganancia promedio"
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
        nota="Falta la receta, las unidades o un precio"
        icono={CircleAlert}
        tono={cifras.sinCosto > 0 ? 'naranja' : 'apagado'}
      />
    </>
  );
}

const PILDORA = 'rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors';

/** Qué productos se ven y en qué orden. */
function Filtros({ filtros }: { filtros: FiltrosDeCostos }) {
  const otroOrden = filtros.orden === 'porcentaje' ? 'nombre' : 'porcentaje';
  return (
    <nav aria-label="Filtros" className="flex flex-wrap items-center gap-1.5 px-6 pb-4 md:px-7">
      {FILTROS.map(([filtro, texto]) => (
        <Link
          key={filtro}
          href={enlaceDeCostos({ ...filtros, filtro })}
          aria-current={filtros.filtro === filtro ? 'page' : undefined}
          className={cn(
            PILDORA,
            filtros.filtro === filtro
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
          )}
        >
          {texto}
        </Link>
      ))}
      <Link
        href={enlaceDeCostos({ ...filtros, orden: otroOrden })}
        className={cn(PILDORA, 'ml-auto text-slate-500 hover:bg-slate-100')}
      >
        {otroOrden === 'nombre' ? 'Ordenar por nombre' : 'Ordenar por ganancia'}
      </Link>
    </nav>
  );
}

export default async function Costos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeCostos>;
}) {
  const filtros = filtrosDeCostos(await searchParams);
  const { datos: filas } = await exigirPaginaYLeer('admin', (c) => listarCostos(c, filtros));
  const vacio = vacioDeCostos(filtros.filtro);
  return (
    <Escena
      titulo="Costos"
      subtitulo="Cuánto te cuesta cada producto y cuánto te deja con el precio del menú."
      icono={Calculator}
      acciones={
        <BotonEnlace href="/admin/costos/ajustes" icono={SlidersHorizontal}>
          Márgenes y agregados
        </BotonEnlace>
      }
      ayuda="costos"
    >
      <Grilla>
        <Cifras cifras={cifrasDeCostos(filas)} />
        <Bloque
          lleno
          titulo="Productos"
          nota="Del que menos deja al que más. Tocá uno para cargar o cambiar su receta."
          icono={Calculator}
          tono="violeta"
          accion={<Chip tono="violeta">{cantidadDeResultados(filas.length)}</Chip>}
        >
          <Filtros filtros={filtros} />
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
