import { ScrollText } from 'lucide-react';
import { TarjetaDeMovimiento } from './TarjetaDeMovimiento';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { PildoraDePeriodo } from '@/components/bento/Periodo';
import { Vacio } from '@/components/bento/Pildoras';
import { opcionesDeModulo, type FiltrosDeAuditoria as LosFiltros } from '@/lib/auditoria/pantalla';
import type { Nombres, RegistroDeAuditoria } from '@/lib/auditoria/textos';

type Persona = { id: string; nombre: string };

/** Desde, hasta, quién y qué módulo, en píldoras. */
export function FiltrosDeAuditoria({
  filtros,
  personas,
  hoy,
  rol,
}: {
  filtros: LosFiltros;
  personas: Persona[];
  hoy: string;
  rol: 'admin' | 'encargado';
}) {
  return (
    <Filtros accion="/admin/auditoria">
      <PildoraDePeriodo desde={filtros.desde} hasta={filtros.hasta} hoy={hoy} />
      <PildoraDeSeleccion
        name="persona"
        etiqueta="Persona"
        valor={filtros.persona ?? ''}
        opciones={[
          { valor: '', texto: 'Todas las personas' },
          { valor: 'sistema', texto: 'El sistema' },
          ...personas.map((p) => ({ valor: p.id, texto: p.nombre })),
        ]}
      />
      <PildoraDeSeleccion
        name="modulo"
        etiqueta="Módulo"
        valor={filtros.modulo ?? ''}
        opciones={[{ valor: '', texto: 'Todos los módulos' }, ...opcionesDeModulo(rol)]}
      />
    </Filtros>
  );
}

/** Los movimientos, uno por tarjeta, como un diario: qué pasó, con qué datos y quién; uno abre su detalle. */
export function ListaDeRegistros({
  registros,
  nombres,
}: {
  registros: RegistroDeAuditoria[];
  nombres: Nombres;
}) {
  if (registros.length === 0)
    return (
      <Vacio
        enTarjeta
        icono={ScrollText}
        titulo="Sin movimientos"
        texto="No hay nada con esos filtros."
      />
    );
  return (
    <ul aria-label="Registros" className="space-y-2 px-6 pb-6 md:px-7">
      {registros.map((registro) => (
        <TarjetaDeMovimiento key={registro.id} registro={registro} nombres={nombres} />
      ))}
    </ul>
  );
}
