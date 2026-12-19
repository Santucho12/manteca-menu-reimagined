import type { Metadata } from 'next';
import { Ban, Receipt, ShoppingCart, Store, Ticket, Wallet } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Paginado } from '@/components/bento/Filas';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { puedeEntrar } from '@/lib/acceso/estados';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { personasDeCaja } from '@/lib/caja/consultas';
import { diaEnArgentina } from '@/lib/fechas';
import type { Cliente } from '@/lib/supabase/cliente';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { cantidadDePaginas } from '@/lib/usuarios/presentacion';
import { canalesDeVenta, listarVentas } from '@/lib/ventas/consultas';
import { vueltoDeLaDireccion } from '@/lib/ventas/edicion';
import {
  enlaceDeVentas,
  filtrosDeVentas,
  tarjetasDelResumen,
  type FiltrosDeVentas as LosFiltros,
  type ParametrosDeVentas,
} from '@/lib/ventas/pantalla';
import { FiltrosDeVentas, ListaDeVentas } from './PiezasDeVentas';
import { Vuelto } from './Vuelto';

export const metadata: Metadata = { title: 'Ventas' };

// Los tipos de venta son un ajuste del sistema: solo del admin (pedido 231).
const Acciones = ({ conTipos }: { conTipos: boolean }) => (
  <>
    <BotonEnlace href="/admin/vender" estilo="principal" icono={ShoppingCart}>
      Vender
    </BotonEnlace>
    {conTipos ? (
      <BotonEnlace href="/admin/ventas/canales" icono={Store}>
        Tipos de venta
      </BotonEnlace>
    ) : null}
  </>
);

// Todo en una tanda: la lista, los tipos y las personas.
const leer = (cliente: Cliente, filtros: LosFiltros) =>
  Promise.all([listarVentas(cliente, filtros), canalesDeVenta(cliente), personasDeCaja(cliente)]);

export default async function Ventas({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeVentas>;
}) {
  const parametros = await searchParams;
  const hoy = diaEnArgentina(new Date());
  const filtros = filtrosDeVentas(parametros, hoy);
  const { estado, datos } = await exigirPaginaYLeer('caja', (c) => leer(c, filtros));
  const [lista, tipos, personas] = datos;
  const [cobrado, ticket, anuladas] = tarjetasDelResumen(lista.totales);
  return (
    <Escena
      titulo="Ventas"
      subtitulo="Lo que se vendió en el período, venta por venta."
      icono={Receipt}
      acciones={<Acciones conTipos={puedeEntrar(estado, 'admin')} />}
      ayuda="ventas"
    >
      <Grilla>
        <Cifra
          grande
          ancho="mitad"
          etiqueta="Cobrado"
          valor={cobrado!.valor}
          nota={cobrado!.detalle}
          icono={Wallet}
          tono="bien"
        />
        <Cifra
          ancho="cuarto"
          etiqueta="Ticket promedio"
          valor={ticket!.valor}
          nota={ticket!.detalle}
          icono={Ticket}
        />
        <Cifra
          ancho="cuarto"
          etiqueta="Anuladas"
          valor={anuladas!.valor}
          nota={anuladas!.detalle}
          icono={Ban}
          tono="mal"
        />
        <Bloque
          lleno
          titulo="Ventas"
          nota="Tocá una para ver el detalle."
          icono={Receipt}
          tono="violeta"
          accion={<Chip>{cantidadDeResultados(lista.total)}</Chip>}
        >
          <div className="px-6 pb-4 md:px-7">
            <FiltrosDeVentas filtros={filtros} tipos={tipos} personas={personas} hoy={hoy} />
          </div>
          <ListaDeVentas
            filas={lista.filas}
            tipos={tipos.filter((t) => t.activo).map((t) => t.nombre)}
          />
        </Bloque>
      </Grilla>
      <Paginado
        pagina={lista.pagina}
        ultima={cantidadDePaginas(lista.total)}
        enlaceA={(pagina) => enlaceDeVentas({ ...filtros, pagina }, hoy)}
      />
      <Vuelto efectivoCentavos={vueltoDeLaDireccion(parametros.vuelto)} />
    </Escena>
  );
}
