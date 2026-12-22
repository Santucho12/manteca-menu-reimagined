'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Receipt } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Controller, useForm, useWatch, type Control, type FieldErrors } from 'react-hook-form';
import { toast } from 'sonner';
import { Entrada } from '@/components/bento/Campos';
import { FechaConAtajos, Opciones } from '@/components/bento/Formulario';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import { atajosDeLaFecha, etiquetaDeLaFecha, hastaDeLaFecha } from '@/lib/gastos/carga';
import type { Opcion, OpcionDeCategoria } from '@/lib/gastos/consultas';
import { esquemaCarga, quedaPorPagar, type DatosDeCarga } from '@/lib/gastos/esquemas';
import { resumenDeRepeticion } from '@/lib/gastos/fijos';
import { avisoDeLaCarga, opcionesDeFrecuencia } from '@/lib/gastos/pantalla';
import { muestraProveedor, porQueNoCambiaElProveedor } from '@/lib/gastos/proveedor';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { conCola } from '@/lib/sinConexion/conCola';
import { cargarGastoDesdeElPanel, editarGastoDesdeElPanel } from './acciones';
import { CamposDelGasto, type PropsDeCampos } from './CamposDelGasto';
import { ResumenDeLaCarga } from './ResumenDeLaCarga';

const REPETICION = [{ valor: 'no', texto: 'No' }, ...opcionesDeFrecuencia()];
const PAGADO = [
  { valor: 'si', texto: 'Sí' },
  { valor: 'no', texto: 'Todavía no' },
];

/** "¿Se repite?" y, si no se repite, "¿Ya lo pagaste?": un fijo deja cada pago por pagar. */
function Preguntas({ control }: { control: Control<DatosDeCarga> }) {
  const seRepite = useWatch({ control, name: 'seRepite' });
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Controller
        control={control}
        name="seRepite"
        render={({ field }) => (
          <Opciones
            nombre="seRepite"
            etiqueta="¿Se repite?"
            opciones={REPETICION}
            valor={field.value}
            alCambiar={field.onChange}
          />
        )}
      />
      {seRepite === 'no' ? (
        <Controller
          control={control}
          name="yaPagado"
          render={({ field }) => (
            <Opciones
              nombre="yaPagado"
              etiqueta="¿Ya lo pagaste?"
              opciones={PAGADO}
              valor={field.value}
              alCambiar={field.onChange}
            />
          )}
        />
      ) : null}
    </div>
  );
}

type PropsDeLaFecha = {
  control: Control<DatosDeCarga>;
  errors: FieldErrors<DatosDeCarga>;
  hoy: string;
  nuevo: boolean;
  deCaja: boolean;
};

/** La fecha del pago, o la del vencimiento si falta pagarlo; si se repite, qué va a pasar. */
function LaFecha({ control, errors, hoy, nuevo, deCaja }: PropsDeLaFecha) {
  const [fecha, seRepite, yaPagado] = useWatch({
    control,
    name: ['fecha', 'seRepite', 'yaPagado'],
  });
  const preguntas = { seRepite, yaPagado };
  const porPagar = quedaPorPagar(preguntas);
  return (
    <div className="space-y-3">
      <Controller
        control={control}
        name="fecha"
        render={({ field }) => (
          <FechaConAtajos
            id="fecha"
            etiqueta={etiquetaDeLaFecha(nuevo, porPagar)}
            valor={field.value}
            alCambiar={field.onChange}
            hasta={hastaDeLaFecha(hoy, preguntas)}
            atajos={atajosDeLaFecha(hoy, porPagar, deCaja)}
            deshabilitado={deCaja}
            error={errors.fecha?.message}
          />
        )}
      />
      {nuevo && seRepite !== 'no' ? (
        <p className="rounded-2xl bg-violet-50 px-4 py-3 text-[13px] text-violet-800">
          {resumenDeRepeticion(fecha, seRepite, hoy)}
        </p>
      ) : null}
    </div>
  );
}

type Props = {
  inicial: DatosDeCarga;
  id?: string;
  categorias: OpcionDeCategoria[];
  proveedores: Opcion[];
  deCaja?: boolean;
  /** Tiene lo que vino: el monto no se cambia. */
  deCompra?: boolean;
  hoy: string;
  pie?: ReactNode;
  /** El saldo a favor que se usó al pagarlo (pedido 225). */
  creditoUsadoCentavos?: number;
};

// Sin id se carga, y sin internet queda en el equipo (pedido 248); con id se corrige.
function useGuardarGasto(id?: string) {
  const router = useRouter();
  const guardar = (datos: DatosDeCarga) =>
    id
      ? editarGastoDesdeElPanel({ ...datos, id })
      : conCola('cargarGasto', cargarGastoDesdeElPanel)(datos);
  const aGastos = () => router.push('/admin/gastos');
  return useGuardar(
    guardar,
    (respuesta) => {
      toast.success(
        respuesta && 'tipo' in respuesta ? avisoDeLaCarga(respuesta.tipo) : 'Gasto guardado',
      );
      aGastos();
    },
    aGastos,
  );
}

/** Cargar (sin id) un gasto suelto, por pagar o fijo, o corregir (con id) un gasto ya cargado. */
export function FormularioDeGasto({ inicial, id, categorias, proveedores, ...resto }: Props) {
  const { deCaja = false, deCompra = false, hoy, pie, creditoUsadoCentavos = 0 } = resto;
  const guardado = useGuardarGasto(id);
  const { register, handleSubmit, control, formState } = useForm<DatosDeCarga>({
    resolver: zodResolver(esquemaCarga(hoy)),
    defaultValues: inicial,
  });
  const [categoriaId, seRepite, yaPagado] = useWatch({
    control,
    name: ['categoriaId', 'seRepite', 'yaPagado'],
  });
  const conProveedor = muestraProveedor(categorias, categoriaId, inicial);
  // Sin el campo a la vista, el gasto se guarda sin proveedor.
  const listos = (datos: DatosDeCarga) => (conProveedor ? datos : { ...datos, proveedorId: '' });
  const cargarIgual = handleSubmit((datos) =>
    guardado.enviar({ ...listos(datos), cargarIgual: true }),
  );
  return (
    <form
      onSubmit={handleSubmit((datos) => guardado.enviar(listos(datos)))}
      noValidate
      className={CLASES_DE_GRILLA}
    >
      <Bloque
        ancho="dosTercios"
        titulo={id ? 'El gasto' : 'Qué pagaste'}
        icono={Receipt}
        tono="violeta"
      >
        <div className="space-y-6">
          {id ? null : <Preguntas control={control} />}
          <LaFecha
            control={control}
            errors={formState.errors}
            hoy={hoy}
            nuevo={!id}
            deCaja={deCaja}
          />
          <CamposDelGasto
            control={control as unknown as PropsDeCampos['control']}
            registro={conValorInicial(register, inicial) as unknown as PropsDeCampos['registro']}
            errors={formState.errors}
            inicial={inicial}
            categorias={categorias}
            proveedores={proveedores}
            conProveedor={conProveedor}
            proveedorFijo={porQueNoCambiaElProveedor({ deCompra, creditoUsadoCentavos })}
            deCaja={deCaja}
            deCompra={deCompra}
            medioOpcional={quedaPorPagar({ seRepite, yaPagado })}
          />
          {seRepite === 'no' ? (
            <Entrada
              id="factura-del-gasto"
              etiqueta="Número de factura (opcional)"
              error={formState.errors.comprobante?.message}
              {...register('comprobante')}
            />
          ) : null}
        </div>
      </Bloque>
      <ResumenDeLaCarga
        control={control}
        enviando={guardado.enviando}
        mensaje={guardado.mensaje}
        cargarIgual={cargarIgual}
        nuevo={!id}
        pie={pie}
        creditoUsadoCentavos={creditoUsadoCentavos}
      />
    </form>
  );
}
