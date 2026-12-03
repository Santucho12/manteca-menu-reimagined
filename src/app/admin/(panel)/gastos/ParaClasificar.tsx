'use client';

import { Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { CAJA, ErrorDeEnvio } from '@/components/bento/Campos';
import { LISTA_DE_OPCIONES, OPCION_DE_LISTA } from '@/components/panel/estilos';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { diaDeLaSemana } from '@/lib/caja/diaDeLaSemana';
import type {
  FilaParaClasificar as Gasto,
  Opcion,
  OpcionDeCategoria,
} from '@/lib/gastos/consultas';
import { fechaParaMostrar, opcionesParaElegir } from '@/lib/gastos/pantalla';
import { muestraProveedor } from '@/lib/gastos/proveedor';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';
import { clasificarGastoDesdeElPanel } from './acciones';

type Props = { gasto: Gasto; categorias: OpcionDeCategoria[]; proveedores: Opcion[] };

const SIN_NADA = { categoriaId: '', proveedorId: '' };

// Cada gasto va en una fila baja (pedido 168). En la computadora los desplegables tienen todos el
// mismo ancho, así los montos de las filas quedan uno debajo del otro.
const DISPARADOR = cn(
  CAJA,
  'flex h-10 min-w-0 flex-1 basis-40 cursor-pointer items-center justify-between gap-2 border-none bg-white text-left shadow-none ring-1 ring-slate-200 hover:bg-white hover:ring-slate-300 focus:ring-offset-0 data-[state=open]:ring-2 data-[state=open]:ring-slate-900 [&>span]:truncate lg:w-56 lg:flex-none lg:basis-auto',
);

type PropsDelDesplegable = {
  id: string;
  nombre: string;
  opciones: ReturnType<typeof opcionesParaElegir>;
  valor: string;
  alCambiar: (valor: string) => void;
};

/**
 * Sin la etiqueta encima, para que la fila sea baja: el nombre lo dice el lector de pantalla. La
 * lista es la del panel y no la del navegador (pedido 179); la primera opción es el texto vacío.
 */
function Desplegable({ id, nombre, opciones, valor, alCambiar }: PropsDelDesplegable) {
  const [vacia, ...elegibles] = opciones;
  return (
    <Select value={valor} onValueChange={alCambiar}>
      <SelectTrigger id={id} aria-label={nombre} className={DISPARADOR}>
        <SelectValue placeholder={vacia?.texto} />
      </SelectTrigger>
      <SelectContent
        align="start"
        sideOffset={6}
        className={cn(
          LISTA_DE_OPCIONES,
          'max-h-[min(24rem,var(--radix-select-content-available-height))]',
        )}
      >
        {elegibles.map((o) => (
          <SelectItem key={o.valor} value={o.valor} className={cn(OPCION_DE_LISTA, 'pl-8')}>
            {o.texto}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** El día y el nombre del gasto en un bloque, con el monto al lado. */
function DatosDelGasto({ gasto }: { gasto: Gasto }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 lg:flex-1">
      <div className="min-w-0">
        <p className="text-xs font-medium capitalize text-rose-700">
          {diaDeLaSemana(gasto.fecha)} {fechaParaMostrar(gasto.fecha)}
        </p>
        {/* Baja de renglón en vez de cortarse (pedido 211). */}
        <p className="wrap-break-word text-sm font-semibold text-slate-900">
          {gasto.descripcion ?? 'Sin descripción'}
        </p>
      </div>
      <p className="shrink-0 font-display text-base font-bold tabular-nums text-slate-900">
        {formatearPesos(gasto.monto_centavos)}
      </p>
    </div>
  );
}

/** Un gasto que anotó Caja en su cierre: se le elige la categoría (y el proveedor, si la pide). */
export function FilaParaClasificar({ gasto, categorias, proveedores }: Props) {
  const router = useRouter();
  const [categoriaId, setCategoriaId] = useState('');
  const [proveedorId, setProveedorId] = useState('');
  const [clasificado, setClasificado] = useState(false);
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const conProveedor = muestraProveedor(categorias, categoriaId, SIN_NADA);
  const listo = async () => {
    const datos = { id: gasto.id, categoriaId, proveedorId: conProveedor ? proveedorId : '' };
    if (await hacer(() => clasificarGastoDesdeElPanel(datos))) {
      // Se va en el momento: recargar toda la pantalla de Gastos tarda (pedido 164).
      setClasificado(true);
      toast.success('Gasto clasificado');
      router.refresh();
    }
  };
  if (clasificado) return null;
  return (
    <li className="flex flex-col gap-2 rounded-2xl bg-rose-50/60 px-4 py-2.5 ring-1 ring-rose-100 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-4">
      <DatosDelGasto gasto={gasto} />
      <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
        <Desplegable
          id={`categoria-${gasto.id}`}
          nombre="Categoría"
          opciones={opcionesParaElegir(categorias, '', 'Elegí una categoría')}
          valor={categoriaId}
          alCambiar={setCategoriaId}
        />
        {conProveedor ? (
          <Desplegable
            id={`proveedor-${gasto.id}`}
            nombre="Proveedor"
            opciones={opcionesParaElegir(proveedores, '', 'Elegí un proveedor')}
            valor={proveedorId}
            alCambiar={setProveedorId}
          />
        ) : (
          <span aria-hidden="true" className="hidden w-56 shrink-0 lg:block" />
        )}
        <Boton
          estilo="principal"
          tamano="chico"
          icono={Check}
          disabled={enviando || categoriaId === ''}
          onClick={listo}
        >
          Listo
        </Boton>
      </div>
      {mensaje ? (
        <div className="lg:basis-full">
          <ErrorDeEnvio mensaje={mensaje} />
        </div>
      ) : null}
    </li>
  );
}
