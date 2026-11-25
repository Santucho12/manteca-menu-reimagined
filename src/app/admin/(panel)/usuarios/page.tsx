import type { Metadata } from 'next';
import { Hourglass, ShieldCheck, UserX, Users } from 'lucide-react';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Paginado } from '@/components/bento/Filas';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import type { Cliente } from '@/lib/supabase/cliente';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { contarUsuarios, listarUsuarios } from '@/lib/usuarios/consultas';
import { filtrosDeLaUrl, type ParametrosDeUrl } from '@/lib/usuarios/pantalla';
import {
  cantidadDePaginas,
  enlaceDeUsuarios,
  type FiltroDeEstado,
} from '@/lib/usuarios/presentacion';
import { Filtros } from './Filtros';
import { ListaDeUsuarios } from './ListaDeUsuarios';

export const metadata: Metadata = { title: 'Usuarios' };

type Props = { searchParams: Promise<ParametrosDeUrl> };
type Cuentas = { pendientes: number; activas: number; desactivadas: number };

const contar = (cliente: Cliente, estado: FiltroDeEstado) =>
  contarUsuarios(cliente, { busqueda: null, estado, pagina: 1 });

/** Cuántas cuentas esperan un rol, cuántas entran y cuántas quedaron afuera. */
function Cifras({ cuentas }: { cuentas: Cuentas }) {
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="Esperando rol"
        valor={String(cuentas.pendientes)}
        nota={cuentas.pendientes ? 'Se registraron y no pueden entrar todavía' : 'Nadie espera'}
        icono={Hourglass}
        tono={cuentas.pendientes ? 'naranja' : 'apagado'}
      />
      <Cifra
        etiqueta="Activas"
        valor={String(cuentas.activas)}
        nota="Entran al sistema"
        icono={ShieldCheck}
        tono="bien"
      />
      <Cifra
        etiqueta="Desactivadas"
        valor={String(cuentas.desactivadas)}
        nota="Sin acceso"
        icono={UserX}
        tono="apagado"
      />
    </>
  );
}

export default async function PaginaUsuarios({ searchParams }: Props) {
  const filtros = filtrosDeLaUrl(await searchParams);
  const { perfil, datos } = await exigirPaginaYLeer('admin', (cliente) =>
    Promise.all([
      listarUsuarios(cliente, filtros),
      contar(cliente, 'pendientes'),
      contar(cliente, 'activos'),
      contar(cliente, 'desactivados'),
    ]),
  );
  const [{ filas, total, pagina }, pendientes, activas, desactivadas] = datos;
  return (
    <Escena
      titulo="Usuarios"
      subtitulo="Quién entra al sistema y qué puede hacer."
      icono={Users}
      ayuda="usuarios"
    >
      <Grilla>
        <Cifras cuentas={{ pendientes, activas, desactivadas }} />
        <Bloque
          lleno
          titulo="Las cuentas"
          nota="Las que esperan un rol van primero."
          icono={Users}
          tono="violeta"
          accion={<Chip tono="violeta">{cantidadDeResultados(total)}</Chip>}
        >
          <Filtros filtros={filtros} />
          <ListaDeUsuarios filas={filas} yo={perfil.id} />
          <div className="px-6 pb-4 pt-3 md:px-7">
            <Paginado
              pagina={pagina}
              ultima={cantidadDePaginas(total)}
              enlaceA={(numero) => enlaceDeUsuarios({ ...filtros, pagina: numero })}
            />
          </div>
        </Bloque>
      </Grilla>
    </Escena>
  );
}
