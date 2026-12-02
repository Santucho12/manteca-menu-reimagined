'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Repeat, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { toast } from 'sonner';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { FechaConAtajos } from '@/components/bento/Formulario';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import type { Opcion, OpcionDeCategoria } from '@/lib/gastos/consultas';
import {
  esquemaPorPagarEditado,
  type DatosDePorPagar,
  type PorPagarParaEditar,
} from '@/lib/gastos/editarPorPagar';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { muestraProveedor } from '@/lib/gastos/proveedor';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { CamposDelGasto, type PropsDeCampos } from '../../CamposDelGasto';
import { editarPorPagarDesdeElPanel } from '../acciones';

type Props = PorPagarParaEditar & {
  categorias: OpcionDeCategoria[];
  proveedores: Opcion[];
  hoy: string;
};

function useFormulario({ inicial, categorias }: Props) {
  const router = useRouter();
  const guardado = useGuardar(editarPorPagarDesdeElPanel, () => {
    toast.success('Cambios guardados');
    router.push('/admin/gastos');
  });
  const formulario = useForm<DatosDePorPagar>({
    resolver: zodResolver(esquemaPorPagarEditado),
    defaultValues: inicial,
  });
  const categoriaId = useWatch({ control: formulario.control, name: 'categoriaId' });
  const conProveedor = muestraProveedor(categorias, categoriaId, inicial);
  const enviar = formulario.handleSubmit((datos) =>
    guardado.enviar(conProveedor ? datos : { ...datos, proveedorId: '' }),
  );
  return { ...formulario, guardado, conProveedor, enviar };
}

/** Editar lo por pagar (pedido 185): lo que depende del fijo o de la compra no se ofrece. */
export function FormularioDePorPagar(props: Props) {
  const { inicial, esFijo, deCompra, fijoId } = props;
  const { register, control, formState, guardado, conProveedor, enviar } = useFormulario(props);
  return (
    <form onSubmit={enviar} noValidate className={CLASES_DE_GRILLA}>
      <Bloque
        ancho="dosTercios"
        titulo={esFijo ? 'Solo este pago' : 'Lo que vas a pagar'}
        icono={Repeat}
        tono="violeta"
      >
        <div className="space-y-6">
          {esFijo ? <DelFijo fijoId={fijoId!} vence={inicial.fecha} /> : null}
          {esFijo ? null : <Vencimiento control={control} />}
          <CamposDelGasto
            control={control as unknown as PropsDeCampos['control']}
            registro={conValorInicial(register, inicial) as unknown as PropsDeCampos['registro']}
            errors={formState.errors}
            inicial={inicial as PropsDeCampos['inicial']}
            categorias={props.categorias}
            proveedores={props.proveedores}
            conProveedor={conProveedor}
            sinCategoria={esFijo || deCompra}
            deCompra={deCompra}
            medioOpcional
          />
          {deCompra ? <Aviso>La categoría y el proveedor son los de la compra.</Aviso> : null}
        </div>
      </Bloque>
      <Bloque ancho="tercio" titulo="Guardar" icono={Save} tono="violeta">
        <div className="space-y-2.5">
          <ErrorDeEnvio mensaje={guardado.mensaje} />
          <Boton
            type="submit"
            estilo="principal"
            tamano="grande"
            ancho
            icono={Save}
            // Sin cambios no se guarda: en un fijo, guardar deja ese pago ya cargado.
            disabled={guardado.enviando || !formState.isDirty}
          >
            {guardado.enviando ? 'Guardando...' : 'Guardar cambios'}
          </Boton>
          <BotonEnlace href="/admin/gastos" estilo="cancelar" ancho>
            Cancelar
          </BotonEnlace>
        </div>
      </Bloque>
    </form>
  );
}

const Aviso = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-2xl bg-violet-50 px-4 py-3 text-[13px] text-violet-800">{children}</p>
);

function DelFijo({ fijoId, vence }: { fijoId: string; vence: string }) {
  return (
    <div className="space-y-3">
      <Aviso>
        Es el pago del {fechaParaMostrar(vence)} de un gasto fijo. Lo que cambies acá vale solo para
        este: la fecha, la categoría y el proveedor son los del gasto fijo.
      </Aviso>
      <BotonEnlace href={`/admin/gastos/fijos/${fijoId}`} estilo="cancelar" ancho>
        Editar el gasto fijo (los que vienen)
      </BotonEnlace>
    </div>
  );
}

function Vencimiento({ control }: { control: Control<DatosDePorPagar> }) {
  return (
    <Controller
      control={control}
      name="fecha"
      render={({ field, fieldState }) => (
        <FechaConAtajos
          id="vencimiento"
          etiqueta="Fecha en que vence"
          valor={field.value}
          alCambiar={field.onChange}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}
