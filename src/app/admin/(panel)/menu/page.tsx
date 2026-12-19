import type { Metadata } from 'next';
import { Archive, BookOpen, EyeOff, Tags, TrendingUp, UtensilsCrossed } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Grilla } from '@/components/bento/Grilla';
import { Vacio } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { leerPanel } from '@/lib/menu/consultas';
import { cifrasDelMenu, type CifrasDelMenu } from '@/lib/menu/tablero';
import { BloqueDeCategoria } from './BloqueDeCategoria';
import { BotonCrear } from './BotonCrear';

export const metadata: Metadata = { title: 'Menú' };

const enPlural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que hay en el menú y cuánto de eso ve el cliente en la carta. */
function Cifras({ cifras }: { cifras: CifrasDelMenu }) {
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="En la carta"
        valor={String(cifras.enLaCarta)}
        nota={`de ${enPlural(cifras.productos, 'producto', 'productos')}`}
        icono={BookOpen}
        tono="bien"
      />
      <Cifra
        etiqueta="Categorías"
        valor={String(cifras.categorias)}
        nota={`${cifras.categoriasVisibles} a la vista`}
        icono={Tags}
        tono="violeta"
      />
      <Cifra
        etiqueta="Ocultos o sin precio"
        valor={String(cifras.ocultos + cifras.sinPrecio)}
        nota={`${cifras.ocultos} ocultos · ${cifras.sinPrecio} sin precio`}
        icono={EyeOff}
        tono={cifras.sinPrecio > 0 ? 'mal' : 'apagado'}
      />
    </>
  );
}

// Crear a la izquierda; después, aumentar precios y ver lo desactivado (Santiago, 2026-11-22).
const Acciones = () => (
  <>
    <BotonCrear />
    <BotonEnlace href="/admin/menu/aumento" icono={TrendingUp}>
      Aumentar precios
    </BotonEnlace>
    <BotonEnlace href="/admin/menu/desactivados" icono={Archive}>
      Ver desactivados
    </BotonEnlace>
  </>
);

export default async function Menu() {
  const { datos: menu } = await exigirPaginaYLeer('encargado', leerPanel);
  return (
    <Escena
      titulo="Menú"
      subtitulo="Lo que ve el cliente en la carta: categorías, productos y precios."
      icono={UtensilsCrossed}
      acciones={<Acciones />}
      ayuda="menu"
    >
      <Grilla>
        <Cifras cifras={cifrasDelMenu(menu)} />
        {menu.length === 0 ? (
          <div className="md:col-span-6 xl:col-span-12">
            <Vacio
              icono={UtensilsCrossed}
              titulo="Todavía no hay categorías"
              texto="Empezá con Crear, Categoría: después le cargás sus productos."
            />
          </div>
        ) : (
          menu.map((categoria) => <BloqueDeCategoria key={categoria.id} categoria={categoria} />)
        )}
      </Grilla>
    </Escena>
  );
}
