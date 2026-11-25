import { Boxes, Percent, SlidersHorizontal } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import {
  margenesDelLocal,
  presentacionesParaAjustar,
  type CategoriaParaAjustar,
} from '@/lib/costos/consultas';
import { montoParaEditar } from '@/lib/gastos/plata';
import { FormularioDeAgregado, FormularioDeMargenes } from './Formularios';

export const metadata: Metadata = { title: 'Márgenes y agregados' };

/** Las formas de una categoría: cuánto es cada una lo dice el Menú; acá va lo que se le suma. */
function Categoria({ categoria }: { categoria: CategoriaParaAjustar }) {
  return (
    <Bloque
      ancho="mitad"
      titulo={categoria.nombre}
      nota={`Cuánto es cada forma lo dice el Menú. Un agregado cambia el costo de todos los productos de ${categoria.nombre}.`}
      icono={Boxes}
      tono="naranja"
    >
      <div className="space-y-3">
        {categoria.presentaciones.map((p) => (
          <FormularioDeAgregado
            key={p.id}
            presentacionId={p.id}
            nombre={`${categoria.nombre} · ${p.nombre}`}
            medida={p.medida}
            enMenu={`/admin/menu/categorias/${categoria.id}`}
            inicial={{
              agregado: p.agregadoCentavos === 0 ? '' : montoParaEditar(p.agregadoCentavos),
            }}
          />
        ))}
      </div>
    </Bloque>
  );
}

export default async function AjustesDeCostos() {
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([margenesDelLocal(c), presentacionesParaAjustar(c)]),
  );
  const [margenes, categorias] = datos;
  return (
    <Escena
      titulo="Márgenes y agregados"
      subtitulo="Lo que querés ganar y lo que se suma a cada forma de venta, como la caja."
      icono={SlidersHorizontal}
      arriba={<Volver href="/admin/costos">Costos</Volver>}
      ayuda="costos"
    >
      <Grilla>
        <Bloque
          titulo="Márgenes"
          nota="De lo que cobrás, qué parte querés que te quede."
          icono={Percent}
          tono="bien"
        >
          <FormularioDeMargenes inicial={margenes} />
        </Bloque>
        {categorias.map((categoria) => (
          <Categoria key={categoria.id} categoria={categoria} />
        ))}
      </Grilla>
    </Escena>
  );
}
