'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ClipboardList, Receipt, Truck } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Entrada, Lista } from '@/components/bento/Campos';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import {
  esquemaDesdeGasto,
  esquemaPedido,
  type DatosDePedido,
  type DatosDesdeGasto,
} from '@/lib/compras/esquemas';
import type { FormaParaComprar } from '@/lib/compras/formas';
import { formasDelProveedor } from '@/lib/compras/pantalla';
import { compraDesdeGastoDesdeElPanel, pedirCompraDesdeElPanel } from './acciones';
import { Renglones } from './Renglones';
import { useCargarCompra } from './useCargarCompra';

type Opcion = { valor: string; texto: string };
type PropsDelPedido = {
  proveedores: Opcion[];
  formas: FormaParaComprar[];
  /** El proveedor de la ficha desde donde se arma (pedido 118). */
  proveedorId: string;
};

/** Lo que se le pide al proveedor; después se manda por WhatsApp desde el pedido. */
export function FormularioDePedido({ proveedores, formas, proveedorId: elegido }: PropsDelPedido) {
  const formulario = useForm<DatosDePedido>({
    resolver: zodResolver(esquemaPedido),
    defaultValues: { proveedorId: elegido, renglones: [] },
  });
  const carga = useCargarCompra(pedirCompraDesdeElPanel);
  const [proveedorId, renglones] = useWatch({
    control: formulario.control,
    name: ['proveedorId', 'renglones'],
  });
  const proveedor = proveedores.find((p) => p.valor === proveedorId && p.valor !== '');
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
        vista={
          <VistaPrevia
            icono={ClipboardList}
            titulo={proveedor?.texto ?? 'Elegí el proveedor'}
            nota={renglones?.length === 1 ? '1 artículo' : `${renglones?.length ?? 0} artículos`}
          >
            <p>
              Al guardarlo lo podés mandar por WhatsApp. Cuando llegue, lo recibís desde el pedido.
            </p>
          </VistaPrevia>
        }
        mensaje={carga.mensaje}
        enviando={carga.enviando}
        texto="Guardar pedido"
        cancelar={`/admin/proveedores/${elegido}`}
      />
    </form>
  );
}

type PropsDesdeGasto = {
  gasto: { id: string; resumen: string };
  proveedores: Opcion[];
  formas: FormaParaComprar[];
};

/** Lo que vino en un gasto de Mercadería que ya existe: a mano, de la caja o el pago de algo por pagar. */
export function FormularioDesdeGasto({ gasto, proveedores, formas }: PropsDesdeGasto) {
  const formulario = useForm<DatosDesdeGasto>({
    resolver: zodResolver(esquemaDesdeGasto),
    defaultValues: { gastoId: gasto.id, proveedorId: '', renglones: [], factura: '' },
  });
  const carga = useCargarCompra(compraDesdeGastoDesdeElPanel);
  const proveedorId = useWatch({ control: formulario.control, name: 'proveedorId' });
  const errores = formulario.formState.errors;
  return (
    <form onSubmit={formulario.handleSubmit(carga.enviar)} noValidate className={CLASES_DE_GRILLA}>
      <div className="space-y-4 md:col-span-6 xl:col-span-8">
        <Bloque titulo="A quién" icono={Truck} tono="violeta">
          <div className="grid gap-4 md:grid-cols-2">
            <Lista
              id="proveedor"
              etiqueta="Proveedor"
              opciones={proveedores}
              error={errores.proveedorId?.message}
              {...formulario.register('proveedorId')}
            />
            <Entrada
              id="factura"
              etiqueta="Factura"
              ayuda="Opcional."
              error={errores.factura?.message}
              {...formulario.register('factura')}
            />
          </div>
        </Bloque>
        <Renglones
          formulario={formulario as never}
          formas={formasDelProveedor(formas, proveedorId)}
          conPrecio
          sinProveedor={proveedorId === ''}
        />
      </div>
      <Costado
        titulo="El gasto"
        icono={Receipt}
        tono="naranja"
        vista={
          <VistaPrevia icono={Receipt} titulo="El gasto" nota={gasto.resumen}>
            <p>Si los artículos no llegan al monto, la diferencia va a otros cargos.</p>
          </VistaPrevia>
        }
        mensaje={carga.mensaje}
        enviando={carga.enviando}
        texto="Guardar lo que vino"
        cancelar="/admin/gastos"
      />
    </form>
  );
}
