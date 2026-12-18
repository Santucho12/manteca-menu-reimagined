'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { PackagePlus, ShoppingCart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Entrada } from '@/components/bento/Campos';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import {
  diferenciaValida,
  resumenPorPagar,
  saldoAlEditar,
  textoDeLaDiferencia,
} from '@/lib/compras/diferencia';
import { adondeVolver, type CompraParaEditar } from '@/lib/compras/edicion';
import { esquemaLoQueVino, type DatosDeLoQueVino } from '@/lib/compras/esquemas';
import type { FormaParaComprar } from '@/lib/compras/formas';
import { formasDelProveedor } from '@/lib/compras/pantalla';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { formatearPesos } from '@/lib/plata';
import { editarLoQueVinoDesdeElPanel } from '../../acciones';
import { LaDiferencia } from '../../LaDiferencia';
import { pedirLaDiferencia } from '../../pedirLaDiferencia';
import { Renglones } from '../../Renglones';
import { useValorDeLoQueVino } from '../../useValorDeLoQueVino';

type Props = {
  compra: CompraParaEditar;
  formas: FormaParaComprar[];
  /** Si se vino desde la ventana de pago: se vuelve a ella. */
  desdeElPago: boolean;
  volver: string;
};

function useEdicion({ compra, desdeElPago }: Pick<Props, 'compra' | 'desdeElPago'>) {
  const router = useRouter();
  const [clave] = useState(() => crypto.randomUUID());
  const formulario = useForm<DatosDeLoQueVino>({
    resolver: zodResolver(esquemaLoQueVino),
    defaultValues: compra.inicial,
  });
  const guardado = useGuardar(
    (datos: DatosDeLoQueVino) => editarLoQueVinoDesdeElPanel({ ...datos, clave }),
    // Editar deja una compra nueva en lugar de la anterior: se va a la nueva (pedido 199).
    ({ id }) => {
      toast.success('Lo que vino quedó corregido');
      router.push(adondeVolver({ compraId: id, porPagarId: compra.porPagarId }, desdeElPago));
    },
  );
  const valorCentavos = useValorDeLoQueVino(formulario.control as never);
  // Por pagar y vino menos, la diferencia es una nota de crédito (pedido 229).
  const saldo = saldoAlEditar(compra, valorCentavos);
  const marcar = (message: string) => formulario.setError('diferencia.como', { message });
  const enviar = formulario.handleSubmit(async (datos) => {
    if (!pedirLaDiferencia(datos.diferencia, saldo, compra.deCaja, marcar, compra.pagada)) return;
    await guardado.enviar({
      ...datos,
      diferencia: diferenciaValida(datos.diferencia, saldo, compra.deCaja, compra.pagada),
    });
  });
  return { formulario, guardado, valorCentavos, saldo, enviar };
}

/** Editar lo que vino (pedido 190): los artículos, los otros cargos y, ya pagada, la diferencia. */
export function FormularioDeLoQueVino({ compra, formas, desdeElPago, volver }: Props) {
  const edicion = useEdicion({ compra, desdeElPago });
  const { formulario, guardado, valorCentavos, saldo, enviar } = edicion;
  const errores = formulario.formState.errors;
  return (
    <form onSubmit={enviar} noValidate className={CLASES_DE_GRILLA}>
      <div className="space-y-4 md:col-span-6 xl:col-span-8">
        <Renglones
          formulario={formulario as never}
          formas={formasDelProveedor(formas, compra.proveedorId)}
          sinProveedor={false}
        />
        <Bloque
          titulo="La factura y otros cargos"
          nota="La factura llega con la mercadería. Los otros cargos no cambian el precio de los insumos."
          icono={PackagePlus}
          tono="violeta"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Entrada
              id="factura"
              etiqueta="Factura"
              ayuda="Opcional."
              error={errores.factura?.message}
              {...formulario.register('factura')}
            />
            <Entrada
              id="otros-cargos"
              etiqueta="Otros cargos"
              prefijo="$"
              inputMode="decimal"
              error={errores.otrosCargos?.message}
              {...formulario.register('otrosCargos')}
            />
          </div>
        </Bloque>
        <LaDiferencia
          control={formulario.control as never}
          errores={errores as never}
          saldo={saldo}
          deCaja={compra.deCaja}
          pagada={compra.pagada}
        />
      </div>
      <Costado
        titulo="Resumen"
        icono={ShoppingCart}
        tono="bien"
        vista={
          <Resumen
            compra={compra}
            valorCentavos={valorCentavos}
            saldo={saldo}
            como={formulario.watch('diferencia.como')}
          />
        }
        mensaje={guardado.mensaje}
        enviando={guardado.enviando}
        texto="Guardar lo que vino"
        cancelar={volver}
      />
    </form>
  );
}

type PropsDelResumen = {
  compra: CompraParaEditar;
  valorCentavos: number;
  saldo: number;
  como: string;
};

function Resumen({ compra, valorCentavos, saldo, como }: PropsDelResumen) {
  return (
    <VistaPrevia icono={ShoppingCart} titulo={formatearPesos(valorCentavos)} nota="Lo que vino">
      {compra.pagada ? (
        <>
          <p>Pagaste {formatearPesos(compra.pagadoCentavos + compra.aparteCentavos)}.</p>
          <p>{saldo === 0 ? 'Da lo mismo que lo pagado.' : textoDeLaDiferencia(saldo)}</p>
        </>
      ) : (
        <p>{resumenPorPagar(compra.facturadoCentavos, saldo, como)}</p>
      )}
    </VistaPrevia>
  );
}
