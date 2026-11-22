'use client';

import { Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { formatearPesos } from '@/lib/plata';
import { destinoAlCobrar } from '@/lib/ventas/edicion';
import type { CategoriaParaVender } from '@/lib/vender/catalogo';
import { estadoDelCobro } from '@/lib/vender/cobro';
import type { TipoParaVender } from '@/lib/vender/consultas';
import { descuentoEnCentavos } from '@/lib/vender/descuento';
import { ventaDelTicket } from '@/lib/vender/esquemas';
import type { ItemDelCatalogo } from '@/lib/vender/ticket';
import {
  useCobrar,
  useDescuento,
  useEleccion,
  useMotivoDelPrecio,
  useTicket,
} from '@/lib/vender/useMostrador';
import { usePasos } from '@/lib/vender/usePasos';
import { venderDesdeElMostrador } from './acciones';
import { Catalogo } from './Catalogo';
import { Cobro } from './Cobro';
import { LadoDeLaCuenta } from './LadoDeLaCuenta';

type Props = { catalogo: CategoriaParaVender[]; tipos: TipoParaVender[] };

// Sin internet la venta queda en el equipo: se avisa y no se va a Ventas, que no cargaría.
function avisarSinConexion(venta: { sinConexion?: boolean }) {
  if (!venta.sinConexion) return false;
  toast.warning(
    'Sin conexión: la venta quedó en este equipo y se manda sola cuando vuelva internet.',
  );
  return true;
}

/** El mostrador: el catálogo, la cuenta del cliente y la ventana para cobrar. */
export function Mostrador({ catalogo, tipos }: Props) {
  const router = useRouter();
  const pasos = usePasos(tipos);
  const ticket = useTicket(catalogo);
  const eleccion = useEleccion();
  const descuento = useDescuento();
  const precio = useMotivoDelPrecio(ticket.ticket);
  const [cobrando, setCobrando] = useState(false);
  const descontado = descuentoEnCentavos(ticket.totalCentavos, descuento.elegido);
  const total = ticket.totalCentavos - descontado;
  const cobro = estadoDelCobro(total, eleccion.eleccion, eleccion.pagaCon);
  const cobrar = useCobrar(venderDesdeElMostrador, (venta) => {
    const efectivo = cobro.pagos?.find((p) => p.medio === 'efectivo')?.montoCentavos ?? null;
    ticket.vaciar();
    eleccion.reiniciar();
    descuento.reiniciar();
    precio.setMotivo('');
    pasos.reiniciar();
    setCobrando(false);
    if (avisarSinConexion(venta)) return;
    toast.success(`Venta guardada: ${formatearPesos(venta.totalCentavos)}`);
    router.push(destinoAlCobrar(efectivo));
  });
  const elegir = (forma: ItemDelCatalogo) =>
    forma.gramosDeLaForma ? pasos.pesar(forma, ticket.ticket) : ticket.sumar(forma);
  const confirmar = () =>
    cobro.pagos &&
    cobrar.enviar({
      ...ventaDelTicket(
        ticket.ticket,
        cobro.pagos,
        pasos.tipo === pasos.local ? null : pasos.tipo,
        descuento.elegido ?? undefined,
      ),
      ...(precio.aMano ? { motivoPrecio: precio.motivo } : {}),
      totalCentavos: total,
    });
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_minmax(340px,420px)]">
      <Catalogo catalogo={catalogo} ticket={ticket.ticket} elegir={elegir} />
      <LadoDeLaCuenta
        ticket={ticket}
        pasos={pasos}
        pie={
          <Boton
            estilo="principal"
            tamano="grande"
            ancho
            icono={Wallet}
            disabled={ticket.ticket.length === 0}
            onClick={() => setCobrando(true)}
          >
            Cobrar
          </Boton>
        }
      />
      <Cobro
        abierta={cobrando}
        cerrar={() => setCobrando(false)}
        tipos={tipos}
        tipo={pasos.tipo}
        elegirTipo={pasos.setTipo}
        eleccion={eleccion}
        descuento={descuento}
        precio={precio}
        cobro={cobro}
        descontado={descontado}
        totalCentavos={total}
        enviando={cobrar.enviando}
        mensaje={cobrar.mensaje}
        confirmar={confirmar}
      />
    </div>
  );
}
