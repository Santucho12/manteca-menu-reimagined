import type { Metadata } from 'next';
import { Receipt, ShoppingCart, UtensilsCrossed } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Vacio } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { catalogoParaVender, tiposParaVender } from '@/lib/vender/consultas';
import { SinMandar } from './SinMandar';
import { VenderEnPantalla } from './VenderEnPantalla';

export const metadata: Metadata = { title: 'Vender' };

export default async function Vender() {
  const { datos, perfil } = await exigirPaginaYLeer('caja', (cliente) =>
    Promise.all([catalogoParaVender(cliente), tiposParaVender(cliente)]),
  );
  const [catalogo, tipos] = datos;
  const quien = { id: perfil.id, nombre: perfil.nombre };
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
      {catalogo.length === 0 ? (
        <>
          <SinMandar quien={quien} />
          <Vacio
            icono={UtensilsCrossed}
            titulo="Todavía no hay productos con precio en el menú"
            texto="Cargalos en Menú y vuelven a aparecer acá."
          />
        </>
      ) : (
        <VenderEnPantalla catalogo={catalogo} tipos={tipos} quien={quien} />
      )}
    </Escena>
  );
}
