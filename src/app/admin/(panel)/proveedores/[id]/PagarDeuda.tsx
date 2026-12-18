'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, HandCoins } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { Casilla } from '@/components/bento/Formulario';
import { ListaPropia } from '@/components/bento/ListaPropia';
import { Ventana } from '@/components/bento/Ventana';
import { montoParaEditar } from '@/lib/gastos/plata';
import { centavosDeMonto } from '@/lib/gastos/plata';
import { opcionesDeMedio } from '@/lib/gastos/pantalla';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { formatearPesos } from '@/lib/plata';
import type { Deuda } from '@/lib/proveedores/ficha';
import { esquemaDeLaDeuda, type FormularioDeLaDeuda } from '@/lib/proveedores/esquemaDeLaDeuda';
import { repartoDeLaDeuda } from '@/lib/proveedores/repartoDeLaDeuda';
import { pagarDeudaDesdeElPanel } from '../acciones';

type Props = { proveedorId: string; deudas: Deuda[]; hoy: string };
type Form = Control<FormularioDeLaDeuda>;

const sumaDe = (deudas: Deuda[], ids: string[]) =>
  deudas.filter((d) => ids.includes(d.clave)).reduce((s, d) => s + d.montoCentavos, 0);

/** Lo que se paga: cada cosa por pagar con su casilla, todas tildadas de entrada. */
function LoTildado({
  control,
  deudas,
  alCambiar,
}: {
  control: Form;
  deudas: Deuda[];
  alCambiar: (ids: string[]) => void;
}) {
  return (
    <Controller
      control={control}
      name="ids"
      render={({ field }) => (
        <div className="space-y-2">
          {deudas.map((d) => (
            <Casilla
              key={d.clave}
              id={`deuda-${d.clave}`}
              etiqueta={`${d.nombre} · ${formatearPesos(d.montoCentavos)}`}
              ayuda={d.parcial ?? d.vence}
              checked={field.value.includes(d.clave)}
              onChange={(e) => {
                const ids = e.target.checked
                  ? deudas
                      .filter((x) => x.clave === d.clave || field.value.includes(x.clave))
                      .map((x) => x.clave)
                  : field.value.filter((id) => id !== d.clave);
                field.onChange(ids);
                alCambiar(ids);
              }}
            />
          ))}
        </div>
      )}
    />
  );
}

/** Cómo queda: cuántas enteras, cuánto de la siguiente y lo que le queda. */
function ComoQueda({ control, deudas }: { control: Form; deudas: Deuda[] }) {
  const [ids, monto] = useWatch({ control, name: ['ids', 'monto'] });
  const elegidas = deudas.filter((d) => ids.includes(d.clave));
  const { texto, error } = repartoDeLaDeuda(elegidas, centavosDeMonto(monto ?? '') ?? 0);
  if (error)
    return (
      <p role="alert" className="text-[13px] font-semibold text-rose-700">
        {error}
      </p>
    );
  return texto ? (
    <p className="rounded-2xl bg-slate-50 p-4 text-[14px] text-slate-700">{texto}</p>
  ) : null;
}

function FormularioDeLaDeuda({ proveedorId, deudas, hoy, cerrar }: Props & { cerrar: () => void }) {
  const router = useRouter();
  const guardado = useGuardar(pagarDeudaDesdeElPanel, () => {
    cerrar();
    toast.success('Pago anotado');
    router.refresh();
  });
  const todas = deudas.map((d) => d.clave);
  const { register, handleSubmit, control, formState, setValue } = useForm<FormularioDeLaDeuda>({
    resolver: zodResolver(esquemaDeLaDeuda(hoy)),
    defaultValues: {
      proveedorId,
      ids: todas,
      monto: montoParaEditar(sumaDe(deudas, todas)),
      medioDePago: '' as FormularioDeLaDeuda['medioDePago'],
      fecha: hoy,
      comprobante: '',
      credito: '',
      clave: crypto.randomUUID(),
    },
  });
  const { errors } = formState;
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className="space-y-5">
      <LoTildado
        control={control}
        deudas={deudas}
        alCambiar={(ids) => setValue('monto', montoParaEditar(sumaDe(deudas, ids)))}
      />
      <Entrada
        id="cuanto-pagas"
        etiqueta="Cuánto pagás"
        prefijo="$"
        inputMode="decimal"
        error={errors.monto?.message ?? errors.ids?.message}
        {...register('monto')}
      />
      <ComoQueda control={control} deudas={deudas} />
      <Controller
        control={control}
        name="medioDePago"
        render={({ field }) => (
          <ListaPropia
            id="medio-de-la-deuda"
            etiqueta="Medio de pago"
            opciones={[{ valor: '', texto: 'Elegí cómo se pagó' }, ...opcionesDeMedio()]}
            valor={field.value}
            alCambiar={field.onChange}
            error={errors.medioDePago?.message}
          />
        )}
      />
      <Entrada
        id="factura-de-la-deuda"
        etiqueta="Número de factura (opcional)"
        {...register('comprobante')}
      />
      <ErrorDeEnvio mensaje={guardado.mensaje} />
      <Boton type="submit" estilo="principal" ancho icono={Check} disabled={guardado.enviando}>
        {guardado.enviando ? 'Anotando...' : 'Anotar el pago'}
      </Boton>
    </form>
  );
}

/** Pagarle varias cosas juntas o un monto; lo que no alcanza queda por pagar (pedido 227). */
export function PagarDeuda(props: Props) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <Boton estilo="principal" icono={HandCoins} onClick={() => setAbierta(true)}>
        Pagar deuda
      </Boton>
      <Ventana
        abierta={abierta}
        cerrar={() => setAbierta(false)}
        titulo="Pagar deuda"
        nota="Lo que pagás va a lo más viejo primero. Lo que no alcanza queda por pagar."
        icono={HandCoins}
        tono="bien"
      >
        <FormularioDeLaDeuda {...props} cerrar={() => setAbierta(false)} />
      </Ventana>
    </>
  );
}
