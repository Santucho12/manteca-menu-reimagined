'use client';

import type { FieldErrors } from 'react-hook-form';
import { Entrada, Lista } from '@/components/bento/Campos';
import type { Registro } from '@/lib/formularios/valorInicial';
import type { Opcion, OpcionDeCategoria } from '@/lib/gastos/consultas';
import type { DatosDeCarga } from '@/lib/gastos/esquemas';
import { opcionesDeMedio, opcionesParaElegir } from '@/lib/gastos/pantalla';

// Los campos que comparten un gasto y un fijo: categoría, proveedor, monto, medio y descripción.
type Campos = Pick<
  DatosDeCarga,
  'categoriaId' | 'monto' | 'descripcion' | 'proveedorId' | 'medioDePago'
>;

export type PropsDeCampos = {
  registro: Registro<Campos>;
  errors: FieldErrors<Campos>;
  inicial: Campos;
  categorias: OpcionDeCategoria[];
  proveedores: Opcion[];
  /** El proveedor va solo si la categoría lo pide (o si el gasto ya tenía uno). */
  conProveedor: boolean;
  /** El gasto salió de un cierre: su monto se corrige anulando el cierre. */
  deCaja?: boolean;
  /** Lo por pagar elige el medio al pagarse. */
  medioOpcional?: boolean;
};

export function CamposDelGasto({
  registro,
  errors,
  inicial,
  categorias,
  proveedores,
  conProveedor,
  deCaja = false,
  medioOpcional = false,
}: PropsDeCampos) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Lista
        id="categoria"
        etiqueta="Categoría"
        opciones={opcionesParaElegir(categorias, inicial.categoriaId, 'Elegí una categoría')}
        error={errors.categoriaId?.message}
        {...registro('categoriaId')}
      />
      {conProveedor ? (
        <Lista
          id="proveedor"
          etiqueta="Proveedor"
          opciones={opcionesParaElegir(proveedores, inicial.proveedorId, 'Elegí un proveedor')}
          error={errors.proveedorId?.message}
          {...registro('proveedorId')}
        />
      ) : null}
      <Entrada
        id="monto"
        etiqueta="Monto"
        prefijo="$"
        inputMode="decimal"
        readOnly={deCaja}
        ayuda={deCaja ? 'Salió de un cierre: se corrige anulando el cierre.' : undefined}
        error={errors.monto?.message}
        {...registro('monto')}
      />
      <Lista
        id="medio-de-pago"
        etiqueta={medioOpcional ? 'Medio de pago (opcional)' : 'Medio de pago'}
        opciones={[
          { valor: '', texto: medioOpcional ? 'Lo elegís al pagarlo' : 'Elegí cómo se pagó' },
          ...opcionesDeMedio(inicial.medioDePago),
        ]}
        error={errors.medioDePago?.message}
        {...registro('medioDePago')}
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
