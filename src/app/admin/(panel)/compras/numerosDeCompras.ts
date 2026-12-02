import { CircleCheck, Clock, Package, ShoppingCart, TriangleAlert } from 'lucide-react';
import type { ComponentProps } from 'react';
import type { Cifra } from '@/components/bento/Cifra';
import type { ResumenDeCompras } from '@/lib/compras/resumenDelMes';
import { formatearPesos } from '@/lib/plata';

type NumeroDeCompras = Pick<
  ComponentProps<typeof Cifra>,
  'etiqueta' | 'valor' | 'nota' | 'icono' | 'tono'
>;

/** Por pagar pasa a Vencido, en rojo, si algo ya venció: es una alerta. */
function loPorPagar(r: ResumenDeCompras): NumeroDeCompras {
  const valor = formatearPesos(r.porPagarCentavos);
  if (r.vencidoCentavos > 0) {
    const nota = `De ${valor} por pagar`;
    const vencido = formatearPesos(r.vencidoCentavos);
    return { etiqueta: 'Vencido', valor: vencido, nota, icono: TriangleAlert, tono: 'mal' };
  }
  const hay = r.porPagarCentavos > 0;
  return {
    etiqueta: 'Por pagar',
    valor,
    nota: hay ? 'Todavía no venció' : 'Nada por pagar',
    icono: Clock,
    tono: hay ? 'naranja' : 'apagado',
  };
}

const COMPRADO: NumeroDeCompras = {
  etiqueta: 'Comprado',
  valor: '',
  nota: 'En el mes, sin lo anulado',
  icono: ShoppingCart,
  tono: 'turquesa',
};
const PAGADO: NumeroDeCompras = {
  etiqueta: 'Pagado',
  valor: '',
  nota: 'Ya salió la plata',
  icono: CircleCheck,
  tono: 'bien',
};
const CANTIDAD: NumeroDeCompras = {
  etiqueta: 'Compras',
  valor: '',
  nota: 'Sin las anuladas',
  icono: Package,
  tono: 'apagado',
};

/** Los cuatro números del mes de Compras (pedido 200), con la tarjeta de Costos. */
export function numerosDeCompras(r: ResumenDeCompras): NumeroDeCompras[] {
  return [
    { ...COMPRADO, valor: formatearPesos(r.compradoCentavos) },
    { ...PAGADO, valor: formatearPesos(r.pagadoCentavos) },
    loPorPagar(r),
    { ...CANTIDAD, valor: String(r.cantidad) },
  ];
}
