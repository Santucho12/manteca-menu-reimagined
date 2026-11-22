'use client';

import { Check, ShoppingBasket } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { ErrorDeEnvio, Lista } from '@/components/bento/Campos';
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
import { clasificarGastoDesdeElPanel } from './acciones';

type Props = { gasto: Gasto; categorias: OpcionDeCategoria[]; proveedores: Opcion[] };

const SIN_NADA = { categoriaId: '', proveedorId: '' };

/** Un gasto que anotó Caja en su cierre: se le elige la categoría (y el proveedor, si la pide). */
export function FilaParaClasificar({ gasto, categorias, proveedores }: Props) {
  const router = useRouter();
  const [categoriaId, setCategoriaId] = useState('');
  const [proveedorId, setProveedorId] = useState('');
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const conProveedor = muestraProveedor(categorias, categoriaId, SIN_NADA);
  const listo = async () => {
    const datos = { id: gasto.id, categoriaId, proveedorId: conProveedor ? proveedorId : '' };
    if (await hacer(() => clasificarGastoDesdeElPanel(datos))) {
      toast.success('Gasto clasificado');
      router.refresh();
    }
  };
  return (
    <li className="grid gap-4 rounded-[22px] bg-orange-50/60 p-4 ring-1 ring-orange-100 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
      <div className="min-w-0 lg:self-center">
        <p className="text-xs font-medium capitalize text-orange-700">
          {diaDeLaSemana(gasto.fecha)} {fechaParaMostrar(gasto.fecha)}
        </p>
        <p className="truncate text-[15px] font-semibold text-slate-900">
          {gasto.descripcion ?? 'Sin descripción'}
        </p>
        <p className="font-display text-lg font-bold tabular-nums text-slate-900">
          {formatearPesos(gasto.monto_centavos)}
        </p>
      </div>
      <Lista
        id={`categoria-${gasto.id}`}
        etiqueta="Categoría"
        opciones={opcionesParaElegir(categorias, '', 'Elegí una categoría')}
        value={categoriaId}
        onChange={(evento) => setCategoriaId(evento.target.value)}
        className="bg-white"
      />
      {conProveedor ? (
        <Lista
          id={`proveedor-${gasto.id}`}
          etiqueta="Proveedor"
          opciones={opcionesParaElegir(proveedores, '', 'Elegí un proveedor')}
          value={proveedorId}
          onChange={(evento) => setProveedorId(evento.target.value)}
          className="bg-white"
        />
      ) : (
        <span aria-hidden="true" className="hidden lg:block" />
      )}
      <div className="flex flex-wrap gap-2">
        <BotonEnlace href={`/admin/compras/desde-gasto/${gasto.id}`} icono={ShoppingBasket}>
          Es una compra
        </BotonEnlace>
        <Boton
          estilo="principal"
          icono={Check}
          disabled={enviando || categoriaId === ''}
          onClick={listo}
        >
          Listo
        </Boton>
      </div>
      {mensaje ? (
        <div className="lg:col-span-4">
          <ErrorDeEnvio mensaje={mensaje} />
        </div>
      ) : null}
    </li>
  );
}
