import type { Metadata } from 'next';
import { ClipboardList, Hourglass, PackageCheck, Plus, ShoppingCart, Truck } from 'lucide-react';
import Link from 'next/link';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { PildoraDePeriodo } from '@/components/bento/Periodo';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { listarCompras } from '@/lib/compras/consultas';
import {
  enlaceDeCompras,
  filtrosDeCompras,
  type EstadoDeLista,
  type FiltrosDeCompras,
  type ParametrosDeCompras,
} from '@/lib/compras/pantalla';
import { cifrasDeCompras, type CifrasDeCompras } from '@/lib/compras/tablero';
import { diaEnArgentina } from '@/lib/fechas';
import { proveedoresParaElegir } from '@/lib/materia-prima/consultas';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';
import { TablaDeCompras } from './TablaDeCompras';

export const metadata: Metadata = { title: 'Compras' };

const ESTADOS: [EstadoDeLista, string][] = [
  ['todas', 'Todas'],
  ['pedida', 'Pedidas'],
  ['recibida', 'Recibidas'],
  ['anulada', 'Anuladas'],
];

function Cifras({ cifras }: { cifras: CifrasDeCompras }) {
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="Recibido en el período"
        valor={formatearPesos(cifras.recibidoCentavos)}
        nota={cifras.recibidas === 1 ? '1 compra' : `${cifras.recibidas} compras`}
        icono={PackageCheck}
        tono="bien"
      />
      <Cifra
        etiqueta="Por pagar"
        valor={formatearPesos(cifras.porPagarCentavos)}
        nota={cifras.porPagar === 1 ? '1 compra' : `${cifras.porPagar} compras`}
        icono={Hourglass}
        tono={cifras.porPagar > 0 ? 'naranja' : 'apagado'}
      />
      <Cifra
        etiqueta="Pedidos sin recibir"
        valor={String(cifras.pedidas)}
        nota="Esperando que lleguen"
        icono={Truck}
        tono={cifras.pedidas > 0 ? 'violeta' : 'apagado'}
      />
    </>
  );
}

type PropsDeFiltros = {
  filtros: FiltrosDeCompras;
  proveedores: { id: string; nombre: string }[];
  hoy: string;
};

/** El período y el proveedor en píldoras; el estado, en atajos. */
function FiltrosDeLaLista({ filtros, proveedores, hoy }: PropsDeFiltros) {
  const ocultos: Record<string, string> =
    filtros.estado === 'todas' ? {} : { estado: filtros.estado };
  return (
    <div className="space-y-3 px-6 pb-4 md:px-7">
      <Filtros accion="/admin/compras" ocultos={ocultos}>
        <PildoraDePeriodo desde={filtros.desde} hasta={filtros.hasta} hoy={hoy} />
        <PildoraDeSeleccion
          name="proveedor"
          etiqueta="Proveedor"
          valor={filtros.proveedor ?? ''}
          opciones={[
            { valor: '', texto: 'Todos los proveedores' },
            ...proveedores.map((p) => ({ valor: p.id, texto: p.nombre })),
          ]}
        />
      </Filtros>
      <nav aria-label="Estado" className="flex flex-wrap gap-1.5">
        {ESTADOS.map(([estado, texto]) => (
          <Link
            key={estado}
            href={enlaceDeCompras({ ...filtros, estado })}
            aria-current={filtros.estado === estado ? 'page' : undefined}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors',
              filtros.estado === estado
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
            )}
          >
            {texto}
          </Link>
        ))}
      </nav>
    </div>
  );
}

const Acciones = () => (
  <>
    <BotonEnlace href="/admin/compras/pedido" icono={ClipboardList}>
      Armar pedido
    </BotonEnlace>
    <BotonEnlace href="/admin/compras/nueva" estilo="principal" icono={Plus}>
      Cargar compra
    </BotonEnlace>
  </>
);

export default async function Compras({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeCompras>;
}) {
  const hoy = diaEnArgentina(new Date());
  const filtros = filtrosDeCompras(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([listarCompras(c, filtros), proveedoresParaElegir(c, filtros.proveedor)]),
  );
  const [filas, proveedores] = datos;
  return (
    <Escena
      titulo="Compras"
      subtitulo="La mercadería que entra, con lo que llegó y a qué precio."
      icono={ShoppingCart}
      acciones={<Acciones />}
      ayuda="compras"
    >
      <Grilla>
        <Cifras cifras={cifrasDeCompras(filas)} />
        <Bloque
          lleno
          titulo="Compras y pedidos"
          nota="Tocá una para ver lo que llegó, recibirla o anularla."
          icono={ShoppingCart}
          tono="naranja"
          accion={<Chip tono="naranja">{cantidadDeResultados(filas.length)}</Chip>}
        >
          <FiltrosDeLaLista filtros={filtros} proveedores={proveedores} hoy={hoy} />
          <TablaDeCompras filas={filas} />
        </Bloque>
      </Grilla>
    </Escena>
  );
}
