'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ClipboardList, Truck } from 'lucide-react';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { Lista } from '@/components/bento/Campos';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { esquemaPedido, type DatosDePedido } from '@/lib/compras/esquemas';
import type { FormaParaComprar } from '@/lib/compras/formas';
import { formasDelProveedor } from '@/lib/compras/pantalla';
import { inicialDelPedido, textoDelEstimado, totalEstimado } from '@/lib/compras/pedido';
import { cambiarPedidoDesdeElPanel, pedirCompraDesdeElPanel } from './acciones';
import { Renglones } from './Renglones';
import { useCargarCompra } from './useCargarCompra';

type Opcion = { valor: string; texto: string };
type PropsDelPedido = {
  proveedores: Opcion[];
  formas: FormaParaComprar[];
  /** El proveedor de la ficha desde donde se arma (pedido 118). */
  proveedorId: string;
  /** El pedido sin recibir que se cambia, con lo que tenía (pedido 124). */
  cambiar?: { id: string; renglones: { formaId: string; cantidadPedida: number | null }[] } | null;
};
type PropsDeLaVista = {
  formulario: UseFormReturn<DatosDePedido>;
  proveedores: Opcion[];
  formas: FormaParaComprar[];
};

/** A quién se le pide, cuántos artículos y cuánto saldría. */
function VistaDelPedido({ formulario, proveedores, formas }: PropsDeLaVista) {
  const [proveedorId, renglones = []] = useWatch({
    control: formulario.control,
    name: ['proveedorId', 'renglones'],
  });
  const proveedor = proveedores.find((p) => p.valor === proveedorId && p.valor !== '');
  const estimado = textoDelEstimado(totalEstimado(renglones, formas, proveedorId));
  return (
    <VistaPrevia
      icono={ClipboardList}
      titulo={proveedor?.texto ?? 'Elegí el proveedor'}
      nota={renglones.length === 1 ? '1 artículo' : `${renglones.length} artículos`}
    >
      {estimado ? <p className="font-semibold text-slate-900">{estimado}</p> : null}
      <p>Al guardarlo lo podés mandar por WhatsApp. Cuando llegue, lo recibís desde el pedido.</p>
    </VistaPrevia>
  );
}

/** Lo que se le pide al proveedor, nuevo o cambiando uno; después se manda desde el pedido. */
export function FormularioDePedido(props: PropsDelPedido) {
  const { proveedores, formas, proveedorId: elegido, cambiar = null } = props;
  const formulario = useForm<DatosDePedido>({
    resolver: zodResolver(esquemaPedido),
    defaultValues: inicialDelPedido(elegido, cambiar),
  });
  const carga = useCargarCompra(
    cambiar
      ? (datos) => cambiarPedidoDesdeElPanel({ ...(datos as object), pedidoId: cambiar.id })
      : pedirCompraDesdeElPanel,
  );
  const proveedorId = useWatch({ control: formulario.control, name: 'proveedorId' });
  return (
    <form onSubmit={formulario.handleSubmit(carga.enviar)} noValidate className={CLASES_DE_GRILLA}>
      <div className="space-y-4 md:col-span-6 xl:col-span-8">
        <Bloque titulo="A quién" icono={Truck} tono="violeta">
          <Lista
            id="proveedor"
            etiqueta="Proveedor"
            opciones={proveedores}
            error={formulario.formState.errors.proveedorId?.message}
            {...formulario.register('proveedorId')}
          />
        </Bloque>
        <Renglones
          formulario={formulario as never}
          formas={formasDelProveedor(formas, proveedorId)}
          conPrecio={false}
          sinProveedor={proveedorId === ''}
        />
      </div>
      <Costado
        titulo="El pedido"
        icono={ClipboardList}
        tono="violeta"
        vista={<VistaDelPedido formulario={formulario} proveedores={proveedores} formas={formas} />}
        mensaje={carga.mensaje}
        enviando={carga.enviando}
        texto={cambiar ? 'Guardar cambios' : 'Guardar pedido'}
        cancelar={`/admin/proveedores/${elegido}`}
      />
    </form>
  );
}
