import { Calculator } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import {
  insumosParaReceta,
  recetaDelProducto,
  type PresentacionConCosto,
} from '@/lib/costos/consultas';
import { datosDeLaReceta, insumosDeLaReceta } from '@/lib/costos/formulario';
import { ayudaDelRinde, rindeEnGramos } from '@/lib/costos/medida';
import { formatearPesos } from '@/lib/plata';
import { recetaPorTamano } from '@/lib/costos/resumenDeReceta';
import { Deja } from '../../TablaDeCostos';
import { FormularioDeReceta } from './FormularioDeReceta';

export const metadata: Metadata = { title: 'Receta' };

type Parametros = { params: Promise<{ id: string }> };

// Un número de la tarjeta: el nombre chico arriba y el monto abajo.
function Dato({
  nombre,
  centavos,
  fuerte,
}: {
  nombre: string;
  centavos: number | null;
  fuerte?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{nombre}</p>
      <p
        className={`text-[13px] tabular-nums ${fuerte ? 'font-bold text-slate-900' : 'font-semibold text-slate-600'}`}
      >
        {centavos === null ? '—' : formatearPesos(centavos)}
      </p>
    </div>
  );
}

/** Al costado: lo que cuesta y deja hoy cada presentación (cambia al guardar la receta). */
function LoQueDeja({ presentaciones }: { presentaciones: PresentacionConCosto[] }) {
  return (
    <ul className="space-y-2.5">
      {presentaciones.map((p) => (
        <li
          key={p.presentacionId}
          className="rounded-[18px] bg-blue-50/60 p-4 ring-1 ring-blue-100"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900">{p.nombre}</span>
            <Deja fila={p} />
          </div>
          {p.costo === null ? (
            <p className="mt-2 text-[12px] text-slate-500">Sin costo todavía</p>
          ) : (
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-blue-100 pt-3">
              <Dato nombre="Cuesta" centavos={p.costo} />
              <Dato nombre="Se vende a" centavos={p.precio} fuerte />
              <Dato nombre="Sugerido" centavos={p.sugerido} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export default async function RecetaDelProductoPagina({ params }: Parametros) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([recetaDelProducto(c, id), insumosParaReceta(c)]),
  );
  const [receta, insumos] = datos;
  if (!receta) notFound();
  const opciones = insumosDeLaReceta(insumos, receta);
  return (
    <Escena
      titulo={receta.producto.producto}
      subtitulo={`${receta.producto.categoria} · su receta y lo que le cuesta`}
      icono={Calculator}
      arriba={<Volver href="/admin/costos">Costos</Volver>}
      ayuda="costos"
    >
      <div className="space-y-12">
        {recetaPorTamano(receta) ? (
          receta.presentaciones.map((p) => (
            <FormularioDeReceta
              key={p.id}
              inicial={datosDeLaReceta(receta, p.id)}
              insumos={opciones.insumos}
              desactivados={opciones.desactivados}
              tamano={p.nombre}
              ayudaDelRinde={ayudaDelRinde(false)}
              vista={
                <LoQueDeja
                  presentaciones={receta.producto.presentaciones.filter(
                    (x) => x.presentacionId === p.id,
                  )}
                />
              }
            />
          ))
        ) : (
          <FormularioDeReceta
            inicial={datosDeLaReceta(receta, '')}
            insumos={opciones.insumos}
            desactivados={opciones.desactivados}
            tamano={null}
            ayudaDelRinde={ayudaDelRinde(rindeEnGramos(receta.producto.presentaciones))}
            vista={<LoQueDeja presentaciones={receta.producto.presentaciones} />}
          />
        )}
      </div>
    </Escena>
  );
}
