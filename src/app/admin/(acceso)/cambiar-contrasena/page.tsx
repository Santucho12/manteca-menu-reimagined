import type { Metadata } from 'next';
import { PILDORA_SECUNDARIA, TituloDeAcceso } from '@/components/formularios/Acceso';
import { exigirPagina } from '@/lib/acceso/servidor';
import { FormularioCambioObligado } from './FormularioCambioObligado';

export const metadata: Metadata = { title: 'Cambiá tu contraseña' };

// Mientras no la cambie, el resto del panel la manda de vuelta aca. Salir siempre se puede.
export default async function PaginaCambioObligado() {
  const { perfil } = await exigirPagina('cambiar-contrasena');
  return (
    <>
      <TituloDeAcceso
        inicio="Cambiá tu"
        resaltado="contraseña"
        subtitulo={`${perfil.nombre}, entraste con una contraseña temporal. Elegí una nueva para seguir.`}
      />
      <FormularioCambioObligado />
      <form action="/admin/salir" method="post" className="mt-[22px]">
        <button type="submit" className={PILDORA_SECUNDARIA}>
          Salir
        </button>
      </form>
    </>
  );
}
