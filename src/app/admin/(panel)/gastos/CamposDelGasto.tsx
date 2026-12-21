'use client';

import { Controller, type Control, type FieldErrors } from 'react-hook-form';
import { Entrada, Lista } from '@/components/bento/Campos';
import { ListaPropia } from '@/components/bento/ListaPropia';
import type { Registro } from '@/lib/formularios/valorInicial';
import type { Opcion, OpcionDeCategoria } from '@/lib/gastos/consultas';
import type { DatosDeCarga } from '@/lib/gastos/esquemas';
import { ayudaDelMonto } from '@/lib/gastos/montoDeCompra';
import { opcionesDeMedio, opcionesParaElegir } from '@/lib/gastos/pantalla';

// Los campos que comparten un gasto y un fijo: categoría, proveedor, monto, medio y descripción.
type Campos = Pick<
  DatosDeCarga,
  'categoriaId' | 'monto' | 'descripcion' | 'proveedorId' | 'medioDePago'
>;

export type PropsDeCampos = {
  registro: Registro<Campos>;
  control: Control<Campos>;
  errors: FieldErrors<Campos>;
  inicial: Campos;
  categorias: OpcionDeCategoria[];
  proveedores: Opcion[];
  /** El proveedor va solo si la categoría lo pide (o si el gasto ya tenía uno). */
  conProveedor: boolean;
  /** Por qué no se cambia el proveedor: es el de la compra o el del saldo usado (pedido 241). */
  proveedorFijo?: string | undefined;
  /** El gasto salió de un cierre: su monto se corrige anulando el cierre. */
  deCaja?: boolean;
  /** Tiene lo que vino: su monto sale de los artículos. */
  deCompra?: boolean;
  /** Lo por pagar elige el medio al pagarse. */
  medioOpcional?: boolean;
  /** La categoría y el proveedor son los del fijo o la compra: no se ofrecen. */
  sinCategoria?: boolean;
};

type PropsDelProveedor = Pick<
  PropsDeCampos,
  'registro' | 'errors' | 'inicial' | 'proveedores' | 'proveedorFijo'
>;

/** Sin campo que cambiar, el formulario guarda el proveedor que tenía. */
function ElProveedor(props: PropsDelProveedor) {
  const { registro, errors, inicial, proveedores, proveedorFijo } = props;
  const nombre = proveedores.find((p) => p.id === inicial.proveedorId)?.nombre ?? '';
  if (proveedorFijo)
    return (
      <Entrada
        id="proveedor"
        etiqueta="Proveedor"
        value={nombre}
        readOnly
        ayuda={proveedorFijo}
        error={errors.proveedorId?.message}
      />
    );
  return (
    <Lista
      id="proveedor"
      etiqueta="Proveedor"
      opciones={opcionesParaElegir(proveedores, inicial.proveedorId, 'Elegí un proveedor')}
      error={errors.proveedorId?.message}
      {...registro('proveedorId')}
    />
  );
}

export function CamposDelGasto({
  registro,
  control,
  errors,
  inicial,
  categorias,
  proveedores,
  conProveedor,
  proveedorFijo,
  deCaja = false,
  deCompra = false,
  medioOpcional = false,
  sinCategoria = false,
}: PropsDeCampos) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {sinCategoria ? null : (
        <Lista
          id="categoria"
          etiqueta="Categoría"
          opciones={opcionesParaElegir(categorias, inicial.categoriaId, 'Elegí una categoría')}
          error={errors.categoriaId?.message}
          {...registro('categoriaId')}
        />
      )}
      {conProveedor && !sinCategoria ? (
        <ElProveedor {...{ registro, errors, inicial, proveedores, proveedorFijo }} />
      ) : null}
      <Entrada
        id="monto"
        etiqueta="Monto"
        prefijo="$"
        inputMode="decimal"
        readOnly={deCaja || deCompra}
        ayuda={ayudaDelMonto({ deCaja, deCompra })}
        error={errors.monto?.message}
        {...registro('monto')}
      />
      <Controller
        control={control}
        name="medioDePago"
        render={({ field }) => (
          <ListaPropia
            id="medio-de-pago"
            etiqueta={medioOpcional ? 'Medio de pago (opcional)' : 'Medio de pago'}
            opciones={[
              { valor: '', texto: medioOpcional ? 'Lo elegís al pagarlo' : 'Elegí cómo se pagó' },
              ...opcionesDeMedio(inicial.medioDePago),
            ]}
            valor={field.value}
            alCambiar={field.onChange}
            // Anotado sin medio se puede volver atrás: la primera opción también se elige.
            sePuedeVaciar={medioOpcional}
            error={errors.medioDePago?.message}
          />
        )}
      />
      <div className="md:col-span-2">
        <Entrada
          id="descripcion"
          etiqueta="Descripción"
          placeholder="Ej: Factura de luz de octubre"
          error={errors.descripcion?.message}
          {...registro('descripcion')}
        />
      </div>
    </div>
  );
}
