import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Ban, Receipt, ShoppingCart, Store, Ticket, Wallet } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Paginado } from '@/components/bento/Filas';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { personasDeCaja } from '@/lib/caja/consultas';
import { diaEnArgentina } from '@/lib/fechas';
import type { Cliente } from '@/lib/supabase/cliente';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { cantidadDePaginas } from '@/lib/usuarios/presentacion';
import { canalesDeVenta, listarVentas, ventasRecientes } from '@/lib/ventas/consultas';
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

type ParametrosDeVentasPromesa = Promise<ParametrosDeVentas>;

export const metadata: Metadata = { title: 'Ventas' };

const Vender = () => (
  <BotonEnlace href="/admin/vender" estilo="principal" icono={ShoppingCart}>
    Vender
  </BotonEnlace>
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
  // El admin y Caja: Caja ve solo las de los últimos 30 minutos, sin filtros ni totales (pedido 102).
  const { cliente, estado } = await exigirPaginaYLeer('caja', async () => null);
  const vuelto = <Vuelto efectivoCentavos={vueltoDeLaDireccion(parametros.vuelto)} />;
  if (estado === 'caja') {
    const filas = await ventasRecientes(cliente, new Date());
    return (
      <Escena
        titulo="Ventas"
        subtitulo="Las de los últimos 30 minutos: tocá una para verla o corregirla."
        icono={Receipt}
        acciones={<Vender />}
        ayuda="ventas"
      >
        <Bloque lleno titulo="Recién cobradas" icono={Receipt} tono="bien">
          <ListaDeVentas
            filas={filas}
            vacia="No se cobró ninguna venta en los últimos 30 minutos."
          />
        </Bloque>
        {vuelto}
      </Escena>
    );
  }
  return <ParaElAdmin cliente={cliente} parametros={parametros} vuelto={vuelto} />;
}

// El admin: los números del período, los filtros y la lista.
async function ParaElAdmin({
  cliente,
  parametros,
  vuelto,
}: {
  cliente: Cliente;
  parametros: Awaited<ParametrosDeVentasPromesa>;
  vuelto: ReactNode;
}) {
  const hoy = diaEnArgentina(new Date());
  const filtros = filtrosDeVentas(parametros, hoy);
  const [lista, tipos, personas] = await leer(cliente, filtros);
  const [cobrado, ticket, anuladas] = tarjetasDelResumen(lista.totales);
  return (
    <Escena
      titulo="Ventas"
      subtitulo="Lo que se vendió en el período, venta por venta."
      icono={Receipt}
      acciones={
        <>
          <Vender />
          <BotonEnlace href="/admin/ventas/canales" icono={Store}>
            Tipos de venta
          </BotonEnlace>
        </>
      }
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
      {vuelto}
    </Escena>
  );
}
