'use client';

import { Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { Texto } from '@/components/bento/Campos';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { conCola } from '@/lib/sinConexion/conCola';
import type { CategoriaParaVender } from '@/lib/vender/catalogo';
import { estadoDelCobro, type EleccionDeCobro } from '@/lib/vender/cobro';
import type { TipoParaVender } from '@/lib/vender/consultas';
import type { DescuentoGuardado } from '@/lib/vender/descuento';
import { ventaDelTicket } from '@/lib/vender/esquemas';
import type { ItemDelCatalogo, RenglonDelTicket } from '@/lib/vender/ticket';
import {
  useDescuento,
  useEleccion,
  useMotivoDelPrecio,
  useTicket,
} from '@/lib/vender/useMostrador';
import { usePasos } from '@/lib/vender/usePasos';
import { Catalogo } from '../../../vender/Catalogo';
import { Cobro } from '../../../vender/Cobro';
import { LadoDeLaCuenta } from '../../../vender/LadoDeLaCuenta';
import { editarVentaDesdeElPanel } from '../../acciones';

type Props = {
  id: string;
  catalogo: CategoriaParaVender[];
  tipos: TipoParaVender[];
  inicial: {
    ticket: RenglonDelTicket[];
    tipo: string | null;
    eleccion: EleccionDeCobro;
    descuento: DescuentoGuardado | null;
    motivoPrecio: string;
  };
};

/** Guarda y vuelve a la venta. Si no se pudo, lee de nuevo el menú: pudo cambiar un precio. */
function useGuardarEdicion(id: string) {
  const router = useRouter();
  const editar = async (datos: unknown) => {
    const resultado = await conCola('editarVenta', editarVentaDesdeElPanel)(datos);
    if (!resultado.ok) router.refresh();
    return resultado;
  };
  return useGuardar(
    editar,
    () => {
      toast.success('Venta editada');
      router.push(`/admin/ventas/${id}`);
    },
    () => router.push(`/admin/ventas/${id}`),
  );
}

// Al editar, el porqué del cambio queda en la venta y en Auditoría (pedido 102).
const MotivoDelCambio = ({ valor, cambiar }: { valor: string; cambiar: (t: string) => void }) => (
  <Texto
    id="motivo-de-la-edicion"
    etiqueta="Motivo del cambio"
    placeholder="Ej: se cobró con otro medio"
    maxLength={300}
    value={valor}
    onChange={(e) => cambiar(e.target.value)}
  />
);

/** La venta cargada en el mostrador: se cambia lo que haga falta y se guarda con el motivo. */
export function EditorDeVenta({ id, catalogo, tipos, inicial }: Props) {
  const pasos = usePasos(tipos, inicial.tipo);
  const ticket = useTicket(catalogo, inicial.ticket);
  const eleccion = useEleccion(inicial.eleccion);
  const descuento = useDescuento(ticket.totalCentavos, inicial.descuento);
  const precio = useMotivoDelPrecio(ticket.ticket, inicial.motivoPrecio);
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const total = ticket.totalCentavos - descuento.descontadoCentavos;
  const cobro = estadoDelCobro(total, eleccion.eleccion, eleccion.pagaCon);
  const guardado = useGuardarEdicion(id);
  const elegir = (forma: ItemDelCatalogo) =>
    forma.gramosDeLaForma ? pasos.pesar(forma, ticket.ticket) : ticket.sumar(forma);
  const guardar = () =>
    cobro.pagos &&
    guardado.enviar({
      id,
      motivo,
      ...ventaDelTicket(
        ticket.ticket,
        cobro.pagos,
        pasos.tipo === pasos.local ? null : pasos.tipo,
        descuento.elegido ?? undefined,
      ),
      ...(precio.aMano ? { motivoPrecio: precio.motivo } : {}),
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
            icono={Save}
            disabled={ticket.ticket.length === 0}
            onClick={() => setGuardando(true)}
          >
            Revisar y guardar
          </Boton>
        }
      />
      <Cobro
        abierta={guardando}
        cerrar={() => setGuardando(false)}
        titulo="Guardar los cambios"
        boton="Guardar cambios"
        tipos={tipos}
        tipo={pasos.tipo}
        elegirTipo={pasos.setTipo}
        eleccion={eleccion}
        descuento={descuento}
        precio={precio}
        cobro={cobro}
        salieron={ticket.salieron}
        totalCentavos={total}
        enviando={guardado.enviando}
        mensaje={guardado.mensaje}
        confirmar={guardar}
        extraFalta={motivo.trim().length >= 3 ? null : 'Escribí el motivo del cambio.'}
        extra={<MotivoDelCambio valor={motivo} cambiar={setMotivo} />}
      />
    </div>
  );
}
