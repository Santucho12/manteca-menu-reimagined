'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, ReceiptText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { FechaConAtajos } from '@/components/bento/Formulario';
import { Ventana } from '@/components/bento/Ventana';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { formatearPesos } from '@/lib/plata';
import { esquemaNotaDeCredito, type DatosDeNotaDeCredito } from '@/lib/proveedores/notasDeCredito';
import { cargarNotaDeCreditoDesdeElPanel } from '../acciones';

type Props = { proveedorId: string; hoy: string };

function FormularioDeNota({ proveedorId, hoy, cerrar }: Props & { cerrar: () => void }) {
  const router = useRouter();
  const guardado = useGuardar(cargarNotaDeCreditoDesdeElPanel, () => {
    cerrar();
    toast.success('Nota de crédito cargada');
    router.refresh();
  });
  const { register, handleSubmit, control, formState } = useForm<DatosDeNotaDeCredito>({
    resolver: zodResolver(esquemaNotaDeCredito(hoy)),
    defaultValues: { proveedorId, fecha: hoy, monto: '', comprobante: '' },
  });
  const { errors } = formState;
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className="space-y-5">
      <Controller
        control={control}
        name="fecha"
        render={({ field }) => (
          <FechaConAtajos
            id="fecha-de-la-nota"
            etiqueta="Fecha"
            valor={field.value}
            alCambiar={field.onChange}
            hasta={hoy}
            atajos={[{ texto: 'Hoy', fecha: hoy }]}
            error={errors.fecha?.message}
          />
        )}
      />
      <Entrada
        id="monto-de-la-nota"
        etiqueta="Monto"
        prefijo="$"
        inputMode="decimal"
        error={errors.monto?.message}
        {...register('monto')}
      />
      <Entrada
        id="numero-de-la-nota"
        etiqueta="Número (opcional)"
        error={errors.comprobante?.message}
        {...register('comprobante')}
      />
      <ErrorDeEnvio mensaje={guardado.mensaje} />
      <Boton type="submit" estilo="principal" ancho icono={Check} disabled={guardado.enviando}>
        {guardado.enviando ? 'Cargando...' : 'Cargar la nota'}
      </Boton>
    </form>
  );
}

/** El saldo a favor del proveedor y la carga de una nota de crédito (pedido 220). */
export function NotaDeCredito({ saldoCentavos, ...props }: Props & { saldoCentavos: number }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <div className="flex flex-col gap-4 rounded-[22px] bg-emerald-50 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-[13px] font-semibold text-emerald-700">Saldo a favor</p>
        <p className="font-display text-[28px] font-bold tabular-nums text-emerald-900">
          {formatearPesos(saldoCentavos)}
        </p>
        <p className="text-[13px] text-emerald-700">Se usa al pagarle a este proveedor.</p>
      </div>
      <Boton
        estilo="principal"
        icono={ReceiptText}
        onClick={() => setAbierta(true)}
        className="w-full sm:w-auto"
      >
        Cargar nota de crédito
      </Boton>
      <Ventana
        abierta={abierta}
        cerrar={() => setAbierta(false)}
        titulo="Nota de crédito"
        nota="Resta en Mercadería este mes y queda a favor para pagarle."
        icono={ReceiptText}
        tono="bien"
      >
        <FormularioDeNota {...props} cerrar={() => setAbierta(false)} />
      </Ventana>
    </div>
  );
}
