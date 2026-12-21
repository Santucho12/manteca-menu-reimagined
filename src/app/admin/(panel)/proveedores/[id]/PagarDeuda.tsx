'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, HandCoins, Info } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Controller,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { Casilla, FechaConAtajos } from '@/components/bento/Formulario';
import { ListaPropia } from '@/components/bento/ListaPropia';
import { Aviso } from '@/components/bento/Pildoras';
import { Ventana } from '@/components/bento/Ventana';
import { centavosDeMonto, montoParaEditar } from '@/lib/gastos/plata';
import { opcionesDeMedio } from '@/lib/gastos/pantalla';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { formatearPesos } from '@/lib/plata';
import type { Deuda } from '@/lib/proveedores/ficha';
import { esquemaDeLaDeuda, type FormularioDeLaDeuda } from '@/lib/proveedores/esquemaDeLaDeuda';
import { repartoDeLaDeuda } from '@/lib/proveedores/repartoDeLaDeuda';
import {
  NO_PAGA_LA_SUYA,
  saldoDeLaDeuda,
  saldoParaUsar,
  soloLaSuya,
} from '@/lib/proveedores/saldoDeLaDeuda';
import { sumarDias } from '@/lib/reportes/periodos';
import { pagarDeudaDesdeElPanel } from '../acciones';

type Props = { proveedorId: string; deudas: Deuda[]; hoy: string; saldoCentavos: number };
type Form = Control<FormularioDeLaDeuda>;

const elegidasDe = (deudas: Deuda[], ids: string[]) => deudas.filter((d) => ids.includes(d.clave));
const sumaDe = (deudas: Deuda[], ids: string[]) =>
  elegidasDe(deudas, ids).reduce((s, d) => s + d.montoCentavos, 0);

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

type ConSaldo = { control: Form; deudas: Deuda[]; saldoCentavos: number };

/** Cuánto del saldo a favor sale en este pago (pedido 228), sin la nota de su propia compra. */
function ConElSaldo({ control, deudas, saldoCentavos }: ConSaldo) {
  const [ids, monto, credito] = useWatch({ control, name: ['ids', 'monto', 'credito'] });
  const aCentavos = (m: string | undefined) => centavosDeMonto(m ?? '') ?? 0;
  const paga = aCentavos(monto);
  const puede = saldoParaUsar(elegidasDe(deudas, ids), paga, saldoCentavos);
  const { texto, error } = saldoDeLaDeuda(aCentavos(credito), paga, saldoCentavos, puede);
  if (error)
    return (
      <p role="alert" className="text-[13px] font-semibold text-rose-700">
        {error}
      </p>
    );
  return texto ? <p className="text-[13px] text-emerald-700">{texto}</p> : null;
}

/** Cómo queda: cuántas enteras, cuánto de la siguiente y lo que le queda. */
function ComoQueda({ control, deudas }: { control: Form; deudas: Deuda[] }) {
  const [ids, monto] = useWatch({ control, name: ['ids', 'monto'] });
  const sinTildar = deudas.filter((d) => !ids.includes(d.clave)).map((d) => d.clave);
  const { texto, error } = repartoDeLaDeuda(
    elegidasDe(deudas, ids),
    centavosDeMonto(monto ?? '') ?? 0,
    sumaDe(deudas, sinTildar),
  );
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

/**
 * El saldo a favor, si tiene: va dentro de lo que se paga (pedido 228). Si el campo se va porque lo
 * tildado es la compra de la nota, lo escrito se va con él (pedido 233).
 */
function UsarSaldo({
  register,
  error,
  ...saldo
}: ConSaldo & { register: UseFormRegister<FormularioDeLaDeuda>; error: string | undefined }) {
  const { control, deudas, saldoCentavos } = saldo;
  const ids = useWatch({ control, name: 'ids' });
  if (saldoCentavos <= 0) return null;
  if (soloLaSuya(elegidasDe(deudas, ids)))
    return (
      <Aviso icono={Info}>
        Tiene {formatearPesos(saldoCentavos)} a favor. {NO_PAGA_LA_SUYA}
      </Aviso>
    );
  return (
    <>
      <Entrada
        id="saldo-de-la-deuda"
        etiqueta="Saldo a favor que usás"
        prefijo="$"
        inputMode="decimal"
        ayuda={`Tiene ${formatearPesos(saldoCentavos)} a favor. Va dentro de lo que pagás.`}
        error={error}
        {...register('credito', { shouldUnregister: true })}
      />
      <ConElSaldo {...saldo} />
    </>
  );
}

type PropsDelPago = { control: Form; hoy: string; errors: FieldErrors<FormularioDeLaDeuda> };

/** Qué día se pagó (pedido 241: antes quedaba siempre con la de hoy) y con qué. */
function CuandoYComo({ control, hoy, errors }: PropsDelPago) {
  return (
    <>
      <Controller
        control={control}
        name="fecha"
        render={({ field }) => (
          <FechaConAtajos
            id="fecha-de-la-deuda"
            etiqueta="Fecha del pago"
            valor={field.value}
            alCambiar={field.onChange}
            hasta={hoy}
            atajos={[
              { texto: 'Hoy', fecha: hoy },
              { texto: 'Ayer', fecha: sumarDias(hoy, -1) },
            ]}
            error={errors.fecha?.message}
          />
        )}
      />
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
    </>
  );
}

function FormularioDeLaDeuda({
  proveedorId,
  deudas,
  hoy,
  saldoCentavos,
  cerrar,
}: Props & { cerrar: () => void }) {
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
      <UsarSaldo
        control={control}
        register={register}
        error={errors.credito?.message}
        deudas={deudas}
        saldoCentavos={saldoCentavos}
      />
      <CuandoYComo control={control} hoy={hoy} errors={errors} />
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
