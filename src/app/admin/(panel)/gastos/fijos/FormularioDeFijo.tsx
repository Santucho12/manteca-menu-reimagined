'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Repeat, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Controller, useForm, useWatch, type Control, type FieldErrors } from 'react-hook-form';
import { toast } from 'sonner';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { FechaConAtajos, Opciones } from '@/components/bento/Formulario';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import type { Opcion, OpcionDeCategoria } from '@/lib/gastos/consultas';
import { esquemaFijo, type DatosDeFijo } from '@/lib/gastos/esquemas';
import { opcionesDeFrecuencia } from '@/lib/gastos/pantalla';
import { muestraProveedor } from '@/lib/gastos/proveedor';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { sumarDias } from '@/lib/reportes/periodos';
import { editarFijoDesdeElPanel } from '../acciones-de-configuracion';
import { CamposDelGasto, type PropsDeCampos } from '../CamposDelGasto';

type Props = {
  id: string;
  inicial: DatosDeFijo;
  hoy: string;
  categorias: OpcionDeCategoria[];
  proveedores: Opcion[];
  /** Al costado, arriba de los botones: si está activo o pausado. */
  estado: ReactNode;
};

/** Corregir un gasto fijo: lo ya cargado no cambia; la fecha y cada cuánto valen desde el próximo pago. */
export function FormularioDeFijo({ id, inicial, hoy, categorias, proveedores, estado }: Props) {
  const router = useRouter();
  const guardado = useGuardar(
    (datos: DatosDeFijo) => editarFijoDesdeElPanel({ ...datos, id }),
    () => {
      toast.success('Gasto fijo guardado');
      router.push('/admin/gastos');
    },
  );
  const { register, handleSubmit, control, formState } = useForm<DatosDeFijo>({
    resolver: zodResolver(esquemaFijo(hoy)),
    defaultValues: inicial,
  });
  const categoriaId = useWatch({ control, name: 'categoriaId' });
  const conProveedor = muestraProveedor(categorias, categoriaId, inicial);
  const enviar = handleSubmit((datos) =>
    guardado.enviar(conProveedor ? datos : { ...datos, proveedorId: '' }),
  );
  const { errors } = formState;
  return (
    <form onSubmit={enviar} noValidate className={CLASES_DE_GRILLA}>
      <Bloque ancho="dosTercios" titulo="El gasto fijo" icono={Repeat} tono="violeta">
        <div className="space-y-6">
          <CamposDelGasto
            control={control as unknown as PropsDeCampos['control']}
            registro={conValorInicial(register, inicial) as unknown as PropsDeCampos['registro']}
            errors={errors}
            inicial={inicial}
            categorias={categorias}
            proveedores={proveedores}
            conProveedor={conProveedor}
          />
          <CuandoSePaga control={control} errors={errors} hoy={hoy} />
        </div>
      </Bloque>
      <Lado estado={estado} enviando={guardado.enviando} mensaje={guardado.mensaje} />
    </form>
  );
}

type PropsDeCuando = {
  control: Control<DatosDeFijo>;
  errors: FieldErrors<DatosDeFijo>;
  hoy: string;
};

/** El próximo pago y cada cuánto: valen desde el próximo pago, lo ya cargado no cambia. */
function CuandoSePaga({ control, errors, hoy }: PropsDeCuando) {
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <Controller
          control={control}
          name="proximoPago"
          render={({ field }) => (
            <FechaConAtajos
              id="proximo-pago"
              etiqueta="Próximo pago"
              valor={field.value}
              alCambiar={field.onChange}
              desde={sumarDias(hoy, 1)}
              error={errors.proximoPago?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="frecuencia"
          render={({ field }) => (
            <Opciones
              nombre="frecuencia"
              etiqueta="¿Cada cuánto?"
              opciones={opcionesDeFrecuencia()}
              valor={field.value}
              alCambiar={field.onChange}
            />
          )}
        />
      </div>
      <p className="rounded-2xl bg-violet-50 px-4 py-3 text-[13px] text-violet-800">
        Lo que ya se cargó no cambia. Si cambiás la fecha o cada cuánto, vale desde el próximo pago.
      </p>
    </>
  );
}

type PropsDelLado = { estado: ReactNode; enviando: boolean; mensaje: string | null };

/** Al costado: si está activo o pausado, y los botones para guardar. */
function Lado({ estado, enviando, mensaje }: PropsDelLado) {
  return (
    <Bloque
      ancho="tercio"
      className="md:col-span-6 xl:sticky xl:top-6 xl:col-span-4"
      titulo="Estado"
      icono={Repeat}
      tono="violeta"
    >
      {estado}
      <div className="mt-6 space-y-2.5">
        <ErrorDeEnvio mensaje={mensaje} />
        <Boton
          type="submit"
          estilo="principal"
          tamano="grande"
          ancho
          icono={Save}
          disabled={enviando}
        >
          {enviando ? 'Guardando...' : 'Guardar cambios'}
        </Boton>
        <BotonEnlace href="/admin/gastos" estilo="cancelar" ancho>
          Cancelar
        </BotonEnlace>
      </div>
    </Bloque>
  );
}
