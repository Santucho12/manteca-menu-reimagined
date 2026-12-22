'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDownLeft, ArrowUpRight, Clock, Plus, Receipt } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Anular } from '@/components/bento/Anular';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio, Lista } from '@/components/bento/Campos';
import { Ficha, Fila } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import { Ventana } from '@/components/bento/Ventana';
import {
  esquemaMovimiento,
  notaDelAnotado,
  opcionesDeCategoria,
  textoDelTipo,
  type DatosDeMovimiento,
  type MovimientoDelTurno,
  type TipoDeMovimiento,
} from '@/lib/caja/movimientos';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { conCola } from '@/lib/sinConexion/conCola';
import { formatearPesos } from '@/lib/plata';
import { anotarMovimientoDesdeElPanel, anularMovimientoDesdeElPanel } from './acciones';

type Categoria = { id: string; nombre: string };

function FormularioMovimiento({
  tipo,
  categorias,
  alGuardar,
}: {
  tipo: TipoDeMovimiento;
  categorias: Categoria[];
  alGuardar: () => void;
}) {
  const guardado = useGuardar(
    conCola('anotarMovimiento', anotarMovimientoDesdeElPanel),
    () => {
      toast.success(`${textoDelTipo(tipo)} anotado`);
      alGuardar();
    },
    alGuardar,
  );
  // La hora del toque: sin internet se manda después y queda en este turno (pedido 248).
  const anotar = (datos: DatosDeMovimiento) =>
    guardado.enviar({ ...datos, anotadoEn: new Date().toISOString() });
  const { register, handleSubmit, formState } = useForm<DatosDeMovimiento>({
    resolver: zodResolver(esquemaMovimiento),
    defaultValues: { tipo, monto: '', detalle: '', categoriaId: '' },
  });
  const labelDetalle =
    tipo === 'retiro' ? 'Quién retiró' : tipo === 'ingreso' ? 'De dónde vino' : 'En qué se gastó';
  return (
    <form onSubmit={handleSubmit(anotar)} noValidate className="space-y-4">
      <Entrada
        id="monto"
        etiqueta="Monto"
        prefijo="$"
        inputMode="decimal"
        error={formState.errors.monto?.message}
        {...register('monto')}
      />
      <Entrada
        id="detalle"
        etiqueta={labelDetalle}
        error={formState.errors.detalle?.message}
        {...register('detalle')}
      />
      {tipo === 'gasto' ? (
        <Lista
          id="categoriaId"
          etiqueta="Categoría"
          opciones={opcionesDeCategoria(categorias)}
          error={formState.errors.categoriaId?.message}
          {...register('categoriaId')}
        />
      ) : null}
      <ErrorDeEnvio mensaje={guardado.mensaje} />
      <Boton type="submit" estilo="principal" ancho disabled={guardado.enviando}>
        {guardado.enviando ? 'Guardando...' : `Anotar ${textoDelTipo(tipo).toLowerCase()}`}
      </Boton>
    </form>
  );
}

function FilaMovimiento({ m }: { m: MovimientoDelTurno }) {
  const Icono = m.tipo === 'ingreso' ? ArrowDownLeft : m.tipo === 'gasto' ? Receipt : ArrowUpRight;
  const tono = m.tipo === 'ingreso' ? 'bien' : m.tipo === 'gasto' ? 'naranja' : 'mal';
  const detalle = [m.detalle, m.categoria, notaDelAnotado(m)].filter(Boolean).join(' · ');
  return (
    <Fila
      ficha={<Ficha icono={Icono} tono={tono} />}
      titulo={textoDelTipo(m.tipo)}
      detalle={detalle}
      derecha={
        <div className="flex items-center gap-3">
          <span className="font-display font-bold tabular-nums">
            {formatearPesos(m.montoCentavos)}
          </span>
          {m.puedeAnular ? (
            <Anular
              id={m.id}
              anular={({ id, motivo }) => anularMovimientoDesdeElPanel({ id, motivo })}
              titulo={`Anular ${textoDelTipo(m.tipo).toLowerCase()}`}
              texto="Anular"
              chico
              aviso="Movimiento anulado"
            />
          ) : null}
        </div>
      }
    />
  );
}

function Botones({ abrir }: { abrir: (tipo: TipoDeMovimiento) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Boton icono={Plus} onClick={() => abrir('retiro')}>
        Retiro
      </Boton>
      <Boton icono={Plus} onClick={() => abrir('ingreso')}>
        Ingreso
      </Boton>
      <Boton icono={Plus} onClick={() => abrir('gasto')}>
        Gasto con la caja
      </Boton>
    </div>
  );
}

/** Bloque arriba en Control de cierres y Mis cierres con las acciones rápidas del turno abierto. */
export function TurnoAbierto({
  movimientos,
  categorias,
  abierto = true,
}: {
  movimientos: MovimientoDelTurno[];
  categorias: Categoria[];
  abierto?: boolean;
}) {
  const router = useRouter();
  const [modal, setModal] = useState<TipoDeMovimiento | null>(null);
  const cerrar = () => {
    setModal(null);
    router.refresh();
  };
  return (
    <>
      <Bloque
        titulo="Turno abierto"
        nota="Retiros, ingresos y gastos de la caja anotados en el momento."
        icono={Clock}
        tono="violeta"
        accion={abierto ? <Botones abrir={setModal} /> : undefined}
      >
        {!abierto ? (
          <p className="py-4 text-center text-sm text-slate-500">
            La caja de hoy ya cerró: lo que salga o entre se anota desde mañana.
          </p>
        ) : movimientos.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">
            No hay retiros, ingresos ni gastos anotados en este turno.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {movimientos.map((m) => (
              <FilaMovimiento key={m.id} m={m} />
            ))}
          </div>
        )}
      </Bloque>
      <Ventana
        abierta={modal !== null}
        cerrar={() => setModal(null)}
        titulo={modal ? `Anotar ${textoDelTipo(modal).toLowerCase()}` : ''}
        nota="Queda en el turno actual y viene precargado al cerrar."
        icono={modal === 'ingreso' ? ArrowDownLeft : modal === 'gasto' ? Receipt : ArrowUpRight}
      >
        {modal ? (
          <FormularioMovimiento tipo={modal} categorias={categorias} alGuardar={cerrar} />
        ) : null}
      </Ventana>
    </>
  );
}
