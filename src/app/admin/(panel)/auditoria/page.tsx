import type { Metadata } from 'next';
import { History, ScrollText } from 'lucide-react';
import { Escena } from '@/components/bento/Escena';
import { Paginado } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { puedeEntrar } from '@/lib/acceso/estados';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import {
  cantidadDePaginas,
  listarRegistros,
  nombresDe,
  personasDeAuditoria,
} from '@/lib/auditoria/consultas';
import {
  enlaceDeAuditoria,
  filtrosDeAuditoria,
  type ParametrosDeAuditoria,
} from '@/lib/auditoria/pantalla';
import { diaEnArgentina } from '@/lib/fechas';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { FiltrosDeAuditoria, ListaDeRegistros } from './Registros';

export const metadata: Metadata = { title: 'Auditoría' };

export default async function Auditoria({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeAuditoria>;
}) {
  const hoy = diaEnArgentina(new Date());
  const filtros = filtrosDeAuditoria(await searchParams, hoy);
  const { cliente, estado, datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([listarRegistros(c, filtros), personasDeAuditoria(c)]),
  );
  const [lista, personas] = datos;
  const nombres = await nombresDe(cliente, lista.filas);
  return (
    <Escena
      titulo="Auditoría"
      subtitulo="Todo lo que se cargó, cambió, anuló o desactivó, y quién. No se edita ni se borra."
      icono={History}
      ayuda="auditoria"
    >
      <Bloque
        lleno
        titulo="Movimientos"
        nota="Tocá uno para ver qué cambió."
        icono={ScrollText}
        tono="violeta"
        accion={<Chip>{cantidadDeResultados(lista.total)}</Chip>}
      >
        <div className="px-6 pb-4 md:px-7">
          <FiltrosDeAuditoria
            filtros={filtros}
            personas={personas}
            hoy={hoy}
            rol={puedeEntrar(estado, 'admin') ? 'admin' : 'encargado'}
          />
        </div>
        <ListaDeRegistros registros={lista.filas} nombres={nombres} />
      </Bloque>
      <Paginado
        pagina={lista.pagina}
        ultima={cantidadDePaginas(lista.total)}
        enlaceA={(pagina) => enlaceDeAuditoria({ ...filtros, pagina }, hoy)}
      />
    </Escena>
  );
}
