'use client';

import { Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { formatearPesos } from '@/lib/plata';
import { destinoAlCobrar } from '@/lib/ventas/edicion';
import { paquetesDelCatalogo, type CategoriaParaVender } from '@/lib/vender/catalogo';
import { estadoDelCobro } from '@/lib/vender/cobro';
import type { TipoParaVender } from '@/lib/vender/consultas';
import { ventaDelTicket } from '@/lib/vender/esquemas';
import { ofertasDeLaCuenta } from '@/lib/vender/ofertas';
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
import { BarraDeLaCuenta } from './BarraDeLaCuenta';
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

/** Cobrar, al pie de la cuenta: la barra de la cuenta del celular baja hasta acá. */
function BotonDeCobrar({ vacia, cobrar }: { vacia: boolean; cobrar: () => void }) {
  return (
    <Boton
      id="cobrar-la-cuenta"
      estilo="principal"
      tamano="grande"
      ancho
      icono={Wallet}
      disabled={vacia}
      onClick={cobrar}
    >
      Cobrar
    </Boton>
  );
}

/** El mostrador: el catálogo, la cuenta del cliente y la ventana para cobrar. */
export function Mostrador({ catalogo, tipos }: Props) {
  const router = useRouter();
  const pasos = usePasos(tipos);
  const ticket = useTicket(catalogo);
  const eleccion = useEleccion();
  const descuento = useDescuento(ticket.totalCentavos);
  const precio = useMotivoDelPrecio(ticket.ticket);
  const [cobrando, setCobrando] = useState(false);
  const total = ticket.totalCentavos - descuento.descontadoCentavos;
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
    // Abajo, lugar para la barra de la cuenta del celular: si no, tapaba el final de la cuenta.
    <div className="grid items-start gap-5 max-lg:pb-20 lg:grid-cols-[1fr_minmax(340px,420px)]">
      <Catalogo catalogo={catalogo} ticket={ticket.ticket} elegir={elegir} />
      <LadoDeLaCuenta
        ticket={ticket}
        pasos={pasos}
        ofertas={ofertasDeLaCuenta(ticket.ticket, paquetesDelCatalogo(catalogo))}
        pie={<BotonDeCobrar vacia={ticket.ticket.length === 0} cobrar={() => setCobrando(true)} />}
      />
      <BarraDeLaCuenta
        renglones={ticket.ticket.length}
        totalCentavos={ticket.totalCentavos}
        destino="cobrar-la-cuenta"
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
        salieron={ticket.salieron}
        totalCentavos={total}
        enviando={cobrar.enviando}
        mensaje={cobrar.mensaje}
        confirmar={confirmar}
      />
    </div>
  );
}
