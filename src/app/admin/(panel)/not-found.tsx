import { Home, SearchX } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Vacio } from '@/components/bento/Pildoras';

/** Lo que no existe y lo que no le corresponde a quien entra se ven igual: no se revela cuál es. */
export default function NoEncontrado() {
  return (
    <Escena
      titulo="No encontramos esta página"
      subtitulo="Puede que el enlace esté mal o que ya no exista."
      icono={SearchX}
    >
      <Vacio
        icono={SearchX}
        titulo="Esta página no está"
        texto="Volvé al inicio y entrá desde el menú."
        accion={
          <BotonEnlace href="/admin" estilo="oscuro" icono={Home}>
            Volver al inicio
          </BotonEnlace>
        }
      />
    </Escena>
  );
}
