import type { Metadata } from 'next';
import { History, UserRound } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Bloque } from '@/components/bento/Grilla';
import { Chip, Dato, Datos, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { nombresDe, registroPorId } from '@/lib/auditoria/consultas';
import { queHizo, tablaDelCierre } from '@/lib/auditoria/detalle';
import { repercusionDe } from '@/lib/auditoria/repercusion';
import {
  datoDelRegistro,
  fechaYHora,
  nombreDeAccion,
  nombreDelDato,
  quienFue,
} from '@/lib/auditoria/textos';
import { tonoDeAccion } from '@/lib/panel/tonosDeLaRegla';
import { BotonesDelRegistro, Relato, Repercusion, TablaDeLoCargado } from './PiezasDelRegistro';

export const metadata: Metadata = { title: 'Registro de auditoría' };

export default async function RegistroDeAuditoria({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { cliente, datos: registro } = await exigirPaginaYLeer('encargado', (c) =>
    registroPorId(c, id),
  );
  if (!registro) notFound();
  const nombres = await nombresDe(cliente, [registro]);
  const { modulo, dato } = datoDelRegistro(registro);
  const nombre = nombreDelDato(registro, nombres);
  const tabla = tablaDelCierre(registro, nombres);
  return (
    <Escena
      titulo={`${dato}${nombre ? ` · ${nombre}` : ''}`}
      subtitulo={modulo}
      icono={History}
      arriba={<Volver href="/admin/auditoria">Auditoría</Volver>}
      acciones={<BotonesDelRegistro registro={registro} />}
      ayuda="auditoria"
    >
      <Bloque titulo="Quién y cuándo" icono={UserRound}>
        <Datos>
          <Dato titulo="Quién">{quienFue(registro, nombres)}</Dato>
          <Dato titulo="Cuándo">{fechaYHora(registro.fecha)}</Dato>
          <Dato titulo="Acción">
            <Chip tono={tonoDeAccion(registro.accion)}>{nombreDeAccion(registro.accion)}</Chip>
          </Dato>
        </Datos>
      </Bloque>
      {tabla ? <TablaDeLoCargado filas={tabla} /> : <Relato frases={queHizo(registro, nombres)} />}
      <Repercusion frases={repercusionDe(registro, nombres)} />
    </Escena>
  );
}
