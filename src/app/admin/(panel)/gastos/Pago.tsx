'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, HandCoins, Info } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm, type Control, type UseFormRegister } from 'react-hook-form';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { FechaConAtajos } from '@/components/bento/Formulario';
import { ListaPropia } from '@/components/bento/ListaPropia';
import { Aviso } from '@/components/bento/Pildoras';
import { Ventana } from '@/components/bento/Ventana';
import { esquemaPago, type DatosDePago } from '@/lib/gastos/esquemas';
import { opcionesDeMedio } from '@/lib/gastos/pantalla';
import { pagoInicial, type ItemPorPagar } from '@/lib/gastos/porPagar';
import { ayudaDelMontoDelPago } from '@/lib/gastos/montoDeCompra';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { conCola } from '@/lib/sinConexion/conCola';
import { montoParaEditar } from '@/lib/gastos/plata';
import { formatearPesos } from '@/lib/plata';
import { avisoDeSuNota } from '@/lib/proveedores/saldoDeLaDeuda';
import { sumarDias } from '@/lib/reportes/periodos';
import { pagarDesdeElPanel } from './acciones';

type Props = { item: ItemPorPagar; hoy: string };

/** De una compra, lo que vino se corrige antes de pagar: vuelve a esta ventana (pedido 190). */
const CorregirLoQueVino = ({ compraId }: { compraId: string }) => (
  <Link
    href={`/admin/compras/${compraId}/editar?pagar=1`}
    className="inline-block text-[13px] font-semibold text-slate-600 underline underline-offset-4 hover:text-slate-900"
  >
    ¿Vino distinto? Corregí lo que vino
  </Link>
);

/** El saldo a favor del proveedor, por notas de crédito, para usar en este pago (pedido 220). */
type PropsDelSaldo = { saldo: number; error: string | undefined; usarTodo: () => void };
const SaldoAFavor = ({
  saldo,
  usarTodo,
  ...campo
}: PropsDelSaldo & ReturnType<UseFormRegister<DatosDePago>>) => (
  <div className="space-y-3 rounded-[22px] bg-emerald-50 p-4 ring-1 ring-emerald-200">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-semibold text-emerald-800">
        Tenés <span className="text-base font-bold">{formatearPesos(saldo)}</span> a favor por notas
        de crédito
      </p>
      <Boton estilo="suave" tamano="chico" onClick={usarTodo}>
        Usar todo
      </Boton>
    </div>
    <Entrada
      id="credito-del-pago"
      etiqueta="Saldo a favor que usás"
      prefijo="$"
      inputMode="decimal"
      ayuda="Se descuenta del saldo de este proveedor."
      {...campo}
    />
  </div>
);

/** Usar todo: el saldo, sin pasar de lo que se paga. */
const creditoParaUsar = (item: ItemPorPagar) =>
  montoParaEditar(Math.min(item.saldoAFavorCentavos ?? 0, item.montoCentavos));

type PropsDeFecha = { control: Control<DatosDePago>; hoy: string; error: string | undefined };
const FechaDelPago = ({ control, hoy, error }: PropsDeFecha) => (
  <Controller
    control={control}
    name="fecha"
    render={({ field }) => (
      <FechaConAtajos
        id="fecha-del-pago"
        etiqueta="Fecha del pago"
        valor={field.value}
        alCambiar={field.onChange}
        hasta={hoy}
        atajos={[
          { texto: 'Hoy', fecha: hoy },
          { texto: 'Ayer', fecha: sumarDias(hoy, -1) },
        ]}
        error={error}
      />
    )}
  />
);

function FormularioDePago({ item, hoy, cerrar }: Props & { cerrar: () => void }) {
  const router = useRouter();
  // Una clave por ventana abierta: un toque repetido no anota dos pagos.
  const [clave] = useState(() => crypto.randomUUID());
  const guardado = useGuardar(
    conCola('pagar', pagarDesdeElPanel),
    () => {
      cerrar();
      toast.success('Pago anotado');
      router.refresh();
    },
    cerrar,
  );
  const { register, handleSubmit, control, formState, setValue } = useForm<DatosDePago>({
    resolver: zodResolver(esquemaPago(hoy)),
    defaultValues: pagoInicial(item, hoy, clave),
  });
  const { errors } = formState;
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className="space-y-5">
      <FechaDelPago control={control} hoy={hoy} error={errors.fecha?.message} />
      <Entrada
        id="monto-del-pago"
        etiqueta="Monto"
        prefijo="$"
        inputMode="decimal"
        readOnly={Boolean(item.compraId)}
        ayuda={ayudaDelMontoDelPago(item)}
        error={errors.monto?.message}
        {...register('monto')}
      />
      {item.compraId ? <CorregirLoQueVino compraId={item.compraId} /> : null}
      {item.saldoAFavorCentavos ? (
        <SaldoAFavor
          saldo={item.saldoAFavorCentavos}
          error={errors.credito?.message}
          usarTodo={() => setValue('credito', creditoParaUsar(item))}
          {...register('credito')}
        />
      ) : null}
      {item.saldoDeSuNotaCentavos ? (
        <Aviso icono={Info}>{avisoDeSuNota(item.saldoDeSuNotaCentavos)}</Aviso>
      ) : null}
      <Controller
        control={control}
        name="medioDePago"
        render={({ field }) => (
          <ListaPropia
            id="medio-del-pago"
            etiqueta="Medio de pago"
            opciones={[{ valor: '', texto: 'Elegí cómo se pagó' }, ...opcionesDeMedio()]}
            valor={field.value}
            alCambiar={field.onChange}
            error={errors.medioDePago?.message}
          />
        )}
      />
      <Entrada
        id="factura-del-pago"
        etiqueta="Número de factura (opcional)"
        error={errors.comprobante?.message}
        {...register('comprobante')}
      />
      <ErrorDeEnvio mensaje={guardado.mensaje} />
      <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
        <Boton estilo="cancelar" ancho onClick={cerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" estilo="principal" ancho icono={Check} disabled={guardado.enviando}>
          {guardado.enviando ? 'Anotando...' : 'Anotar el pago'}
        </Boton>
      </div>
    </form>
  );
}

/** Marcar como pago: una ventana con la fecha, el monto y el medio ya completos, para confirmar. */
export function BotonDePago({
  item,
  hoy,
  abierta: alInicio = false,
}: Props & { abierta?: boolean }) {
  const [abierta, setAbierta] = useState(alInicio);
  return (
    <>
      <Boton estilo="principal" tamano="chico" icono={Check} onClick={() => setAbierta(true)}>
        Marcar como pago
      </Boton>
      <Ventana
        abierta={abierta}
        cerrar={() => setAbierta(false)}
        titulo="Marcar como pago"
        nota={`${item.nombre} · ${formatearPesos(item.montoCentavos)}`}
        icono={HandCoins}
        tono="bien"
      >
        <FormularioDePago item={item} hoy={hoy} cerrar={() => setAbierta(false)} />
      </Ventana>
    </>
  );
}
