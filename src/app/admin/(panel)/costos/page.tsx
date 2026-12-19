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
import { puedeEntrar } from '@/lib/acceso/estados';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { filtroPermitido, filtrosQueSeOfrecen } from '@/lib/costos/conMargenes';
import { textoDelPorcentaje } from '@/lib/costos/calculo';
import { listarCostos } from '@/lib/costos/consultas';
import { filtrarCostos, type FiltrosDeCostos } from '@/lib/costos/lista';
import { filtrosDeCostos, vacioDeCostos, type ParametrosDeCostos } from '@/lib/costos/pantalla';
import { cifrasDeCostos, type CifrasDeCostos } from '@/lib/costos/tablero';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { TablaDeCostos } from './TablaDeCostos';

export const metadata: Metadata = { title: 'Costos' };

const SinCosto = ({ cifras, ancho }: { cifras: CifrasDeCostos; ancho: 'cuarto' | 'mitad' }) => (
  <Cifra
    ancho={ancho}
    etiqueta="Sin costo"
    valor={String(cifras.sinCosto)}
    nota="Falta la receta, la medida o un precio"
    icono={CircleAlert}
    tono={cifras.sinCosto > 0 ? 'naranja' : 'apagado'}
  />
);

function CifrasConRecargo({ cifras }: { cifras: CifrasDeCostos }) {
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
      <SinCosto cifras={cifras} ancho="cuarto" />
    </>
  );
}

// El encargado: cuántos tienen su costo y a cuántos les falta, sin lo que dejan (pedido 231).
function CifrasSinRecargo({ cifras, productos }: { cifras: CifrasDeCostos; productos: number }) {
  return (
    <>
      <Cifra
        ancho="mitad"
        etiqueta="Con costo"
        valor={String(productos - cifras.sinCosto)}
        nota={`De ${productos} productos del menú`}
        icono={Calculator}
        tono="bien"
      />
      <SinCosto cifras={cifras} ancho="mitad" />
    </>
  );
}

/** Arriba el buscador; abajo, qué productos se ven, en un desplegable (pedido 133). */
function FiltrosDeLaLista({
  filtros,
  conMargenes,
}: {
  filtros: FiltrosDeCostos;
  conMargenes: boolean;
}) {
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
          opciones={filtrosQueSeOfrecen(conMargenes)}
          valor={filtros.filtro === 'todos' ? '' : filtros.filtro}
        />
      </Filtros>
    </div>
  );
}

const Acciones = ({ conMargenes }: { conMargenes: boolean }) => (
  <>
    <BotonEnlace href="/admin/costos/preparaciones" icono={CookingPot}>
      Preparaciones
    </BotonEnlace>
    {conMargenes ? (
      <BotonEnlace href="/admin/costos/ajustes" icono={SlidersHorizontal}>
        Recargos y packaging
      </BotonEnlace>
    ) : null}
  </>
);

export default async function Costos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeCostos>;
}) {
  const pedidos = filtrosDeCostos(await searchParams);
  // Los números de arriba cuentan todo; la tabla muestra lo filtrado y lo buscado.
  const { estado, datos: todas } = await exigirPaginaYLeer('encargado', (c) =>
    listarCostos(c, { filtro: 'todos', q: '' }),
  );
  const conMargenes = puedeEntrar(estado, 'admin');
  const filtros = { ...pedidos, filtro: filtroPermitido(pedidos.filtro, conMargenes) };
  const filas = filtrarCostos(todas, filtros);
  const cifras = cifrasDeCostos(todas);
  const vacio = vacioDeCostos(filtros.filtro, filtros.q);
  return (
    <Escena
      titulo="Costos"
      subtitulo={
        conMargenes
          ? 'Cuánto te cuesta cada producto y cuánto te deja con el precio del menú.'
          : 'Cuánto cuesta cada producto y a cuánto se vende en el menú.'
      }
      icono={Calculator}
      acciones={<Acciones conMargenes={conMargenes} />}
      ayuda="costos"
    >
      <Grilla>
        {conMargenes ? (
          <CifrasConRecargo cifras={cifras} />
        ) : (
          <CifrasSinRecargo cifras={cifras} productos={todas.length} />
        )}
        <Bloque
          lleno
          titulo="Productos"
          nota="Por categoría, como en el menú. Tocá uno para cargar o cambiar su receta."
          icono={Calculator}
          tono="violeta"
          accion={<Chip tono="violeta">{cantidadDeResultados(filas.length)}</Chip>}
        >
          <FiltrosDeLaLista filtros={filtros} conMargenes={conMargenes} />
          {filas.length === 0 ? (
            <div className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center md:mx-7">
              <p className="font-display text-base font-bold text-slate-900">{vacio.titulo}</p>
              <p className="mt-1 text-sm text-slate-500">{vacio.texto}</p>
            </div>
          ) : (
            <TablaDeCostos filas={filas} conMargenes={conMargenes} />
          )}
        </Bloque>
      </Grilla>
    </Escena>
  );
}
