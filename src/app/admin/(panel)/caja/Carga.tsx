'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Lock,
  MessageSquareText,
  Receipt,
  Wallet,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useForm, type Control, type FieldErrors } from 'react-hook-form';
import { Entrada, Texto } from '@/components/bento/Campos';
import { Bloque } from '@/components/bento/Grilla';
import { destinoDeLaFecha } from '@/lib/caja/cierreACargar';
import { esquemaCierre, type DatosDeCierre } from '@/lib/caja/esquemas';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { CartelDeLoQueQueda } from './CartelDeLoQueQueda';
import { editarCierreDesdeElPanel, guardarCierreDesdeElPanel } from './acciones';
import { LoContado, LoFacturado, QueCierre, type TipoControlado } from './PartesDeLaCarga';
import { ResumenDeLaCarga } from './ResumenDeLaCarga';
import { IngresosDeLaCarga, SalidasDeLaCarga } from './SalidasDeLaCarga';
import { useQuedaQueSigue } from './useQuedaQueSigue';

type Props = {
  inicial: DatosDeCierre;
  hoy?: string;
  /** Con el id se edita un cierre guardado; sin él, se carga uno nuevo. */
  id?: string;
  avisoDelFondo?: string | null;
  tipos?: TipoControlado[];
  categorias?: { id: string; nombre: string }[];
};

type PropsDelCierre = {
  registro: ReturnType<typeof conValorInicial<DatosDeCierre>>;
  errors: FieldErrors<DatosDeCierre>;
  tipos: TipoControlado[];
  control: Control<DatosDeCierre>;
};

// Lo que queda, lo facturado en cada tipo de venta y el comentario.
function ElCierre({ registro, errors, tipos, control }: PropsDelCierre) {
  return (
    <>
      <Bloque
        titulo="Queda en caja"
        nota="El efectivo que se deja para el turno siguiente. Se va anotando con el efectivo contado; si lo cambiás, te avisa qué quiere decir."
        icono={Lock}
      >
        <Entrada
          id="quedaEnCaja"
          etiqueta="Queda en caja"
          prefijo="$"
          inputMode="decimal"
          error={errors.quedaEnCaja?.message}
          {...registro('quedaEnCaja')}
        />
        <CartelDeLoQueQueda control={control} />
      </Bloque>
      {tipos.length > 0 ? (
        <Bloque
          titulo="Tipos de venta"
          nota="Cuánto facturó cada uno, según su propio sistema."
          icono={Receipt}
          tono="naranja"
        >
          <LoFacturado registro={registro} errors={errors} tipos={tipos} />
        </Bloque>
      ) : null}
      <Bloque titulo="Comentario" nota="Opcional." icono={MessageSquareText}>
        <Texto
          id="comentario"
          etiqueta="Comentario (opcional)"
          error={errors.comentario?.message}
          {...registro('comentario')}
        />
      </Bloque>
    </>
  );
}

// Con id se editan los cambios de un cierre guardado; sin id, se guarda uno nuevo.
const guardarSegun = (id?: string) => (datos: DatosDeCierre) =>
  id ? editarCierreDesdeElPanel({ ...datos, id }) : guardarCierreDesdeElPanel(datos);

/** Cargar (o editar) un cierre: los bloques a la izquierda y lo contado, fijo, a la derecha. */
export function Carga({ inicial, hoy, id, avisoDelFondo, tipos = [], categorias = [] }: Props) {
  const router = useRouter();
  const guardado = useGuardar(guardarSegun(id), (r) =>
    router.push(`/admin/caja/cierres/${id ?? (r as { id: string }).id}`),
  );
  const { register, control, handleSubmit, formState, setValue } = useForm<DatosDeCierre>({
    resolver: zodResolver(esquemaCierre),
    defaultValues: inicial,
  });
  const { errors } = formState;
  useQuedaQueSigue(control, setValue);
  const registro = conValorInicial(register, inicial);
  const campoFecha = registro('fecha');
  // Cargando, otra fecha u otro turno vuelve a pedir su fondo.
  const cambiarFecha = (fecha: string) => {
    void campoFecha.onChange({ target: { name: 'fecha', value: fecha }, type: 'change' });
    const destino = !id && hoy ? destinoDeLaFecha(fecha, inicial.fecha, hoy) : null;
    if (destino) router.push(destino);
  };
  const cambiarTurno = (turno: '1' | '2') =>
    router.push(`/admin/caja?fecha=${inicial.fecha}&turno=${turno}`);
  return (
    <form
      onSubmit={handleSubmit(guardado.enviar)}
      noValidate
      className="grid items-start gap-5 xl:grid-cols-12"
    >
      <div className="space-y-5 xl:col-span-8">
        <Bloque titulo="Qué cierre" icono={CalendarClock} tono="amarillo">
          <QueCierre
            registro={registro}
            inicial={inicial}
            fijo={Boolean(id)}
            cambiarFecha={cambiarFecha}
            hoy={hoy}
            cambiarTurno={cambiarTurno}
          />
        </Bloque>
        <Bloque
          titulo="Lo que hay en la caja"
          nota="Contá cada medio. Arrancan en 0: si uno no tuvo ventas, dejalo así."
          icono={Wallet}
          tono="violeta"
        >
          <LoContado registro={registro} errors={errors} avisoDelFondo={avisoDelFondo} />
        </Bloque>
        <Bloque
          titulo="Lo que entró"
          nota="Plata que se metió en la caja durante el turno (por ejemplo, cambio)."
          icono={ArrowDownLeft}
          tono="bien"
        >
          <IngresosDeLaCarga control={control} registro={registro} errors={errors} />
        </Bloque>
        <Bloque
          titulo="Lo que salió"
          nota="Efectivo que se sacó o se usó para pagar algo."
          icono={ArrowUpRight}
          tono="mal"
        >
          <SalidasDeLaCarga
            control={control}
            registro={registro}
            errors={errors}
            categorias={categorias}
          />
        </Bloque>
        <ElCierre registro={registro} errors={errors} tipos={tipos} control={control} />
      </div>
      <div className="self-start xl:sticky xl:top-6 xl:col-span-4">
        <ResumenDeLaCarga
          control={control}
          enviando={guardado.enviando}
          mensaje={guardado.mensaje}
          texto={id ? 'Guardar cambios' : 'Guardar cierre'}
        />
      </div>
    </form>
  );
}
