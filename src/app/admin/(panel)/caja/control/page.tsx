import type { Metadata } from 'next';
import { Banknote, ClipboardCheck, Plus } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Paginado } from '@/components/bento/Filas';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { PildoraDePeriodo } from '@/components/bento/Periodo';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { puedeEntrar } from '@/lib/acceso/estados';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import {
  diasConCierre,
  fondosDelRango,
  listarCierres,
  personasDeCaja,
  toleranciaDeCaja,
  diferenciaGrandeDeCaja,
} from '@/lib/caja/consultas';
import {
  categoriasDeGastoParaCaja,
  horasDeCierreDelLocal,
  movimientosDelTurno,
  turnosPendientes,
} from '@/lib/caja/consultasDeTurnos';
import { diasQueNoAbrio } from '@/lib/caja/dias';
import {
  enlaceDeControl,
  filtrosDeControl,
  opcionesDeEstado,
  sinCierresCargados,
  type FiltrosDeControl,
  type ParametrosDeControl,
} from '@/lib/caja/pantalla';
import { diasSinAbrir } from '@/lib/caja/sinAbrir';
import { diaEnArgentina } from '@/lib/fechas';
import { montoParaEditar } from '@/lib/gastos/plata';
import { puedeAnotar } from '@/lib/caja/turnos';
import { estadoDelMostrador } from '@/lib/vender/consultas';
import { cantidadDeResultados } from '@/lib/panel/lista';
import type { Cliente } from '@/lib/supabase/cliente';
import { cantidadDePaginas } from '@/lib/usuarios/presentacion';
import { FilasDeCierres } from '../FilasDeCierres';
import { TurnoAbierto } from '../TurnoAbierto';
import { Ajustes } from './Ajustes';
import { Pendientes } from './Pendientes';

export const metadata: Metadata = { title: 'Control de cierres' };

// Todo en una tanda: cada viaje a la base suma tiempo.
const leer = (cliente: Cliente, f: FiltrosDeControl) =>
  Promise.all([
    listarCierres(cliente, f),
    personasDeCaja(cliente),
    toleranciaDeCaja(cliente),
    diferenciaGrandeDeCaja(cliente),
    diasConCierre(cliente, f.desde, f.hasta),
    turnosPendientes(cliente, f.desde, f.hasta),
    diasSinAbrir(cliente, f.desde, f.hasta),
    horasDeCierreDelLocal(cliente),
    fondosDelRango(cliente, f.desde, f.hasta),
    movimientosDelTurno(cliente),
    categoriasDeGastoParaCaja(cliente),
    estadoDelMostrador(cliente),
  ]);

// Los días sin cierre no son de nadie: con una persona elegida no se muestran.
const sinPersona = (f: FiltrosDeControl, estado: string) =>
  !f.personaId && (f.estado === null || f.estado === estado);

function FiltrosDelControl({
  filtros,
  personas,
  hoy,
}: {
  filtros: FiltrosDeControl;
  personas: { id: string; nombre: string }[];
  hoy: string;
}) {
  return (
    <Filtros accion="/admin/caja/control">
      <PildoraDePeriodo desde={filtros.desde} hasta={filtros.hasta} hoy={hoy} />
      <PildoraDeSeleccion
        name="persona"
        etiqueta="Persona"
        valor={filtros.personaId ?? ''}
        opciones={[
          { valor: '', texto: 'Todos los empleados' },
          ...personas.map((p) => ({ valor: p.id, texto: p.nombre })),
        ]}
      />
      <PildoraDeSeleccion
        name="estado"
        etiqueta="Estado"
        valor={filtros.estado ?? ''}
        opciones={[{ valor: '', texto: 'Todos los estados' }, ...opcionesDeEstado()]}
      />
    </Filtros>
  );
}

const ajustesDe = (
  horas: { mediodia: string; noche: string },
  tolerancia: number,
  grande: number,
) => ({
  ...horas,
  tolerancia: montoParaEditar(tolerancia),
  diferenciaGrande: montoParaEditar(grande),
});

// Los ajustes de la caja los cambia solo el admin (pedido 231).
const Acciones = ({ ajustes }: { ajustes: ReturnType<typeof ajustesDe> | null }) => (
  <>
    <BotonEnlace href="/admin/caja" estilo="principal" icono={Plus}>
      Cargar cierre
    </BotonEnlace>
    {ajustes ? <Ajustes inicial={ajustes} /> : null}
  </>
);

export default async function ControlDeCierres({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeControl>;
}) {
  const hoy = diaEnArgentina(new Date());
  const filtros = filtrosDeControl(await searchParams, hoy);
  const { estado, datos } = await exigirPaginaYLeer('encargado', (c) => leer(c, filtros));
  const [
    lista,
    personas,
    tolerancia,
    grande,
    conCierre,
    faltan,
    sinAbrir,
    horas,
    fondos,
    movimientos,
    categorias,
    mostrador,
  ] = datos;
  const ultima = cantidadDePaginas(lista.total);
  const ajustes = puedeEntrar(estado, 'admin') ? ajustesDe(horas, tolerancia, grande) : null;
  return (
    <Escena
      titulo="Control de cierres"
      subtitulo="Los cierres de cada turno, quién los cargó y si cierran."
      icono={ClipboardCheck}
      acciones={<Acciones ajustes={ajustes} />}
      ayuda="control"
    >
      <TurnoAbierto
        movimientos={movimientos}
        categorias={categorias}
        abierto={puedeAnotar(mostrador)}
      />
      <Grilla>
        {sinPersona(filtros, 'pendiente') ? <Pendientes turnos={faltan} /> : null}
        <Bloque
          lleno
          titulo="Cierres"
          nota="Tocá uno para ver el resultado medio por medio."
          icono={Banknote}
          tono="violeta"
          accion={<Chip>{cantidadDeResultados(lista.total)}</Chip>}
        >
          <div className="px-6 pb-4 md:px-7">
            <FiltrosDelControl filtros={filtros} personas={personas} hoy={hoy} />
          </div>
          {filtros.estado === 'pendiente' ? null : (
            <FilasDeCierres
              admin
              filas={sinCierresCargados(filtros.estado) ? [] : lista.filas}
              fondos={fondos}
              noAbrio={
                sinPersona(filtros, 'no_abrio') ? diasQueNoAbrio({ conCierre, sinAbrir }) : []
              }
              primera={lista.pagina === 1}
              ultima={lista.pagina >= ultima}
            />
          )}
        </Bloque>
      </Grilla>
      <Paginado
        pagina={lista.pagina}
        ultima={ultima}
        enlaceA={(pagina) => enlaceDeControl({ ...filtros, pagina }, hoy)}
      />
    </Escena>
  );
}
