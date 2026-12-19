import { TrendingUp } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { leerPanel } from '@/lib/menu/consultas';
import { FormularioDeAumento } from './FormularioDeAumento';

export const metadata: Metadata = { title: 'Aumentar precios' };

export default async function AumentarPrecios() {
  const { datos: menu } = await exigirPaginaYLeer('encargado', leerPanel);
  return (
    <Escena
      titulo="Aumentar precios"
      subtitulo="Primero mirá cómo quedan; después lo aplicás. No hay deshacer."
      icono={TrendingUp}
      arriba={<Volver href="/admin/menu">Menú</Volver>}
      ayuda="aumento"
    >
      <FormularioDeAumento categorias={menu.map(({ id, nombre }) => ({ id, nombre }))} />
    </Escena>
  );
}
