'use client';

import { Tags } from 'lucide-react';
import { useState } from 'react';
import { Boton } from '@/components/bento/Botones';
import { Ventana } from '@/components/bento/Ventana';
import type { FilaDeCategoria as Categoria } from '@/lib/gastos/consultas';
import { notaDeCategorias } from '@/lib/gastos/gruposDeCategorias';
import { VistaDeCategoria } from './FormularioDeCategoria';
import { ListaDeCategorias } from './ListaDeCategorias';

const NUEVA = 'nueva';

/** Las tarjetas o, al elegir una, su formulario. Al cerrar la ventana vuelve a las tarjetas. */
function Contenido({ categorias }: { categorias: Categoria[] }) {
  const [elegida, setElegida] = useState<string | null>(null);
  if (elegida === null) {
    return (
      <ListaDeCategorias
        categorias={categorias}
        elegir={setElegida}
        nueva={() => setElegida(NUEVA)}
      />
    );
  }
  // Se busca en cada dibujo: al activarla o desactivarla, la lista llega actualizada.
  return (
    <VistaDeCategoria
      categoria={categorias.find((c) => c.id === elegida)}
      volver={() => setElegida(null)}
    />
  );
}

/** El botón "Categorías" del encabezado y su ventana: sumar, renombrar y desactivar ahí mismo. */
export function BotonDeCategorias({ categorias }: { categorias: Categoria[] }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <Boton icono={Tags} onClick={() => setAbierta(true)}>
        Categorías
      </Boton>
      <Ventana
        abierta={abierta}
        cerrar={() => setAbierta(false)}
        titulo="Categorías de gastos"
        nota={notaDeCategorias(categorias)}
        icono={Tags}
        tono="violeta"
        ancha
      >
        <Contenido categorias={categorias} />
      </Ventana>
    </>
  );
}
