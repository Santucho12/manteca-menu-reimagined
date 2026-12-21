'use client';

import { Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { formatearPesos } from '@/lib/plata';
import { destinoAlCobrar } from '@/lib/ventas/edicion';
import { paquetesDelCatalogo, type CategoriaParaVender } from '@/lib/vender/catalogo';
import { estadoDelCobro } from '@/lib/vender/cobro';
import type { Persona, VentaEnCola } from '@/lib/vender/cola';
import type { TipoParaVender } from '@/lib/vender/consultas';
import type { VentaGuardada } from '@/lib/vender/escritura';
import { ventaDelTicket } from '@/lib/vender/esquemas';
import { ofertasDeLaCuenta } from '@/lib/vender/ofertas';
import type { ItemDelCatalogo } from '@/lib/vender/ticket';
import { borradorDe, useCuentaDelCliente } from '@/lib/vender/useCuentaDelCliente';
import { useCobrar } from '@/lib/vender/useMostrador';
import { venderDesdeElMostrador } from './acciones';
import { BarraDeLaCuenta } from './BarraDeLaCuenta';
import { Catalogo } from './Catalogo';
import { Cobro } from './Cobro';
import { CorrigiendoUna } from './CorrigiendoUna';
import { LadoDeLaCuenta } from './LadoDeLaCuenta';

type Props = {
  catalogo: CategoriaParaVender[];
  tipos: TipoParaVender[];
  quien: Persona;
  /** Una venta que la base rechazó: se cobra de nuevo con la misma clave (pedido 239). */
  corrigiendo: VentaEnCola | null;
  dejarDeCorregir: () => void;
  alArmar: (armada: boolean) => void;
};

const QUEDO_EN_EL_EQUIPO = {
  'sin-conexion':
    'Sin conexión: la venta quedó en este equipo y se manda sola cuando vuelva internet.',
  'sesion-vencida':
    'Tu sesión venció: la venta quedó en este equipo. Volvé a ingresar y se manda sola.',
};

// Si quedó en el equipo se avisa y no se va a Ventas, que no cargaría.
function avisarQueQuedoAca({ enElEquipo }: VentaGuardada) {
  if (enElEquipo) toast.warning(QUEDO_EN_EL_EQUIPO[enElEquipo]);
  return Boolean(enElEquipo);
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
export function Mostrador({ catalogo, tipos, quien, corrigiendo, ...avisar }: Props) {
  const router = useRouter();
  const laCuenta = useCuentaDelCliente(catalogo, tipos, corrigiendo?.borrador);
  const { pasos, ticket, eleccion, descuento, precio } = laCuenta;
  const [cobrando, setCobrando] = useState(false);
  const { alArmar, dejarDeCorregir } = avisar;
  const armada = ticket.ticket.length > 0;
  useEffect(() => alArmar(armada), [alArmar, armada]);
  const total = ticket.totalCentavos - descuento.descontadoCentavos;
  const cobro = estadoDelCobro(total, eleccion.eleccion, eleccion.pagaCon);
  const deQuien = { quien, clave: corrigiendo?.clave };
  const cobrar = useCobrar(venderDesdeElMostrador, deQuien, (venta) => {
    const efectivo = cobro.pagos?.find((p) => p.medio === 'efectivo')?.montoCentavos ?? null;
    laCuenta.reiniciar();
    setCobrando(false);
    dejarDeCorregir();
    if (avisarQueQuedoAca(venta)) return;
    toast.success(`Venta guardada: ${formatearPesos(venta.totalCentavos)}`);
    router.push(destinoAlCobrar(efectivo));
  });
  const elegir = (forma: ItemDelCatalogo) =>
    forma.gramosDeLaForma ? pasos.pesar(forma, ticket.ticket) : ticket.sumar(forma);
  const confirmar = () => {
    if (!cobro.pagos) return;
    const tipo = pasos.tipo === pasos.local ? null : pasos.tipo;
    const venta = ventaDelTicket(ticket.ticket, cobro.pagos, tipo, descuento.elegido ?? undefined);
    const motivo = precio.aMano ? { motivoPrecio: precio.motivo } : {};
    const borrador = borradorDe(laCuenta);
    void cobrar.enviar({ venta: { ...venta, ...motivo, totalCentavos: total }, borrador });
  };
  return (
    // Abajo, lugar para la barra de la cuenta del celular: si no, tapaba el final de la cuenta.
    <div className="grid items-start gap-5 max-lg:pb-20 lg:grid-cols-[1fr_minmax(340px,420px)]">
      {corrigiendo ? <CorrigiendoUna venta={corrigiendo} dejar={dejarDeCorregir} /> : null}
      <Catalogo catalogo={catalogo} ticket={ticket.ticket} elegir={elegir} />
      <LadoDeLaCuenta
        ticket={ticket}
        pasos={pasos}
        ofertas={ofertasDeLaCuenta(ticket.ticket, paquetesDelCatalogo(catalogo))}
        pie={<BotonDeCobrar vacia={!armada} cobrar={() => setCobrando(true)} />}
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
