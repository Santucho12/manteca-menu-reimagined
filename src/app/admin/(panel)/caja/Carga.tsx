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
import { useForm, type FieldErrors } from 'react-hook-form';
import { Entrada, Texto } from '@/components/bento/Campos';
import { Bloque } from '@/components/bento/Grilla';
import { destinoDeLaFecha } from '@/lib/caja/cierreACargar';
import { esquemaCierre, type DatosDeCierre } from '@/lib/caja/esquemas';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { editarCierreDesdeElPanel, guardarCierreDesdeElPanel } from './acciones';
import { LoContado, LoFacturado, QueCierre, type TipoControlado } from './PartesDeLaCarga';
import { ResumenDeLaCarga } from './ResumenDeLaCarga';
import { IngresosDeLaCarga, SalidasDeLaCarga } from './SalidasDeLaCarga';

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
};

// Lo que queda, lo facturado en cada tipo de venta y el comentario.
function ElCierre({ registro, errors, tipos }: PropsDelCierre) {
  return (
    <>
      <Bloque
        titulo="Queda en caja"
        nota="El efectivo que se deja para el turno siguiente."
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

/** Cargar (o editar) un cierre: los bloques a la izquierda y lo contado, fijo, a la derecha. */
export function Carga({ inicial, hoy, id, avisoDelFondo, tipos = [], categorias = [] }: Props) {
  const router = useRouter();
  const guardar = (datos: DatosDeCierre) =>
    id ? editarCierreDesdeElPanel({ ...datos, id }) : guardarCierreDesdeElPanel(datos);
  const guardado = useGuardar(guardar, (r) =>
    router.push(`/admin/caja/cierres/${id ?? (r as { id: string }).id}`),
  );
  const { register, control, handleSubmit, formState } = useForm<DatosDeCierre>({
    resolver: zodResolver(esquemaCierre),
    defaultValues: inicial,
  });
  const registro = conValorInicial(register, inicial);
  const { errors } = formState;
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
          nota="Contá cada medio. Si uno no tuvo ventas, dejalo vacío."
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
        <ElCierre registro={registro} errors={errors} tipos={tipos} />
      </div>
      <div className="xl:col-span-4">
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
