import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import type { CategoriaDelPanel } from '@/lib/menu/panel';
import { cantidadDeProductos } from '@/lib/menu/pantalla';
import { AccionesDelMenu } from './AccionesDelMenu';
import { TablaDeProductos } from './TablaDeProductos';

const Emoji = ({ icono }: { icono: string }) => (
  <span
    aria-hidden="true"
    className="grid size-10 shrink-0 place-items-center rounded-full bg-orange-50 text-xl"
  >
    {icono}
  </span>
);

// Debajo del nombre: el subtítulo de la carta, cuántos productos y cómo se vende.
function notaDe(categoria: CategoriaDelPanel): string {
  const partes = [
    categoria.subtitulo,
    cantidadDeProductos(categoria.productos.length) ?? 'Sin productos',
    categoria.presentaciones.map((p) => p.nombre).join(', '),
  ];
  return partes.filter(Boolean).join(' · ');
}

/** Una categoría del menú en su bloque: su encabezado, sus acciones y la tabla de sus productos. */
export function BloqueDeCategoria({ categoria }: { categoria: CategoriaDelPanel }) {
  return (
    <Bloque
      lleno
      titulo={categoria.nombre}
      nota={notaDe(categoria)}
      marca={<Emoji icono={categoria.icono} />}
      accion={
        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          {categoria.visible ? null : <Chip>Oculta</Chip>}
          <AccionesDelMenu
            tipo="categoria"
            id={categoria.id}
            nombre={categoria.nombre}
            visible={categoria.visible}
            editar={`/admin/menu/categorias/${categoria.id}`}
          />
        </div>
      }
    >
      {categoria.productos.length === 0 ? (
        <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 md:mx-7">
          Todavía no tiene productos. Cargalos con Crear, Producto.
        </p>
      ) : (
        <TablaDeProductos categoria={categoria} />
      )}
    </Bloque>
  );
}
