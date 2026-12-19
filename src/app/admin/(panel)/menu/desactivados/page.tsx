import { Archive } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Bloque } from '@/components/bento/Grilla';
import { Chip, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { leerFilasDelMenu } from '@/lib/menu/consultas';
import { desactivados, type Desactivados } from '@/lib/menu/panel';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { ListaDeDesactivados, type Desactivado } from './ListaDeDesactivados';

export const metadata: Metadata = { title: 'Desactivados del menú' };

const listaDe = ({ categorias, productos }: Desactivados): Desactivado[] => [
  ...categorias.map((c) => ({
    tipo: 'categoria' as const,
    id: c.id,
    nombre: c.nombre,
    detalle: 'Categoría',
  })),
  ...productos.map((p) => ({
    tipo: 'producto' as const,
    id: p.id,
    nombre: p.nombre,
    detalle: `Producto de ${p.categoria}`,
  })),
];

export default async function DesactivadosDelMenu() {
  const { datos: filas } = await exigirPaginaYLeer('encargado', leerFilasDelMenu);
  const lista = listaDe(desactivados(filas));
  return (
    <Escena
      titulo="Desactivados del menú"
      subtitulo="Lo que reactivás vuelve oculto, al final de su lista, para que lo revises antes de mostrarlo."
      icono={Archive}
      arriba={<Volver href="/admin/menu">Menú</Volver>}
      ayuda="menu"
    >
      <Bloque
        lleno
        titulo="Desactivados"
        nota="Ya no se usan. Reactivá lo que vuelva a venderse."
        icono={Archive}
        accion={<Chip>{cantidadDeResultados(lista.length)}</Chip>}
      >
        <ListaDeDesactivados lista={lista} />
      </Bloque>
    </Escena>
  );
}
