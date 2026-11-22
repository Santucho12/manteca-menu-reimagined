import type { Metadata } from 'next';
import { UserRound } from 'lucide-react';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip, Dato, Datos } from '@/components/bento/Pildoras';
import { exigirPagina } from '@/lib/acceso/servidor';
import { nombreDeRol } from '@/lib/usuarios/presentacion';
import { CambioDeContrasena } from './CambioDeContrasena';

export const metadata: Metadata = { title: 'Mi cuenta' };

export default async function MiCuenta() {
  const { perfil } = await exigirPagina('cuenta');
  return (
    <Escena
      titulo="Mi cuenta"
      subtitulo="Tus datos y tu contraseña."
      icono={UserRound}
      ayuda="cuenta"
    >
      <Grilla>
        <Bloque ancho="tercio">
          <div className="flex flex-col items-center gap-3 pb-2 text-center">
            <span className="grid size-20 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-violet-700 font-display text-3xl font-bold text-white shadow-[0_18px_36px_-16px_rgba(124,58,237,0.8)]">
              {perfil.nombre.charAt(0).toUpperCase()}
            </span>
            <div>
              <p className="font-display text-2xl font-bold tracking-tight">{perfil.nombre}</p>
              <Chip tono="violeta">{nombreDeRol(perfil.rol)}</Chip>
            </div>
          </div>
          <Datos>
            <Dato titulo="Email">
              <span className="wrap-anywhere">{perfil.email}</span>
            </Dato>
            <Dato titulo="Rol">{nombreDeRol(perfil.rol)}</Dato>
          </Datos>
        </Bloque>
        <CambioDeContrasena />
      </Grilla>
    </Escena>
  );
}
