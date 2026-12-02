import type { Metadata } from 'next';
import { Receipt, ShoppingCart, UtensilsCrossed } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Vacio } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { catalogoParaVender, tiposParaVender } from '@/lib/vender/consultas';
import { Mostrador } from './Mostrador';
import { SinMandar } from './SinMandar';

export const metadata: Metadata = { title: 'Vender' };

export default async function Vender() {
  const { datos } = await exigirPaginaYLeer('caja', (cliente) =>
    Promise.all([catalogoParaVender(cliente), tiposParaVender(cliente)]),
  );
  const [catalogo, tipos] = datos;
  return (
    <Escena
      titulo="Vender"
      subtitulo="Tocá lo que lleva el cliente y cobrá."
      icono={ShoppingCart}
      acciones={
        <BotonEnlace href="/admin/ventas" icono={Receipt}>
          Volver a Ventas
        </BotonEnlace>
      }
      ayuda="vender"
    >
      <SinMandar />
      {catalogo.length === 0 ? (
        <Vacio
          icono={UtensilsCrossed}
          titulo="Todavía no hay productos con precio en el menú"
          texto="Cargalos en Menú y vuelven a aparecer acá."
        />
      ) : (
        <Mostrador catalogo={catalogo} tipos={tipos} />
      )}
    </Escena>
  );
}
