'use client';

import { Wallet } from 'lucide-react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada } from '@/components/bento/Campos';
import { Aviso } from '@/components/bento/Pildoras';
import type { DatosDeCompras } from '@/lib/compras/esquemas';
import { creditoParaUsar, textoDelSaldoAFavor } from '@/lib/compras/nueva';

/** El saldo a favor con el proveedor elegido, para no olvidarlo al pedirle (pedidos 203 y 241). */
export function SaldoAFavor({ centavos }: { centavos: number }) {
  const texto = textoDelSaldoAFavor(centavos);
  return texto ? (
    <Aviso tono="bien" icono={Wallet}>
      {texto}
    </Aviso>
  ) : null;
}

type Props = { formulario: UseFormReturn<DatosDeCompras>; indice: number; saldoCentavos: number };

/** Ya pagada, cuánto del saldo a favor se usó en este pago (pedido 241). */
export function UsarElSaldo({ formulario, indice, saldoCentavos }: Props) {
  const compra = useWatch({ control: formulario.control, name: `compras.${indice}` });
  if (saldoCentavos <= 0 || compra.pago !== 'pagada') return null;
  const campo = `compras.${indice}.credito` as const;
  return (
    <div className="space-y-3 rounded-[22px] bg-emerald-50 p-4 ring-1 ring-emerald-200">
      <Entrada
        id={`credito-${indice}`}
        etiqueta="Saldo a favor que usaste (opcional)"
        prefijo="$"
        inputMode="decimal"
        ayuda="Va dentro del total: el resto es lo que pusiste."
        error={formulario.formState.errors.compras?.[indice]?.credito?.message}
        {...formulario.register(campo)}
      />
      <Boton
        estilo="suave"
        tamano="chico"
        onClick={() => formulario.setValue(campo, creditoParaUsar(compra, saldoCentavos))}
      >
        Usar todo
      </Boton>
    </div>
  );
}
