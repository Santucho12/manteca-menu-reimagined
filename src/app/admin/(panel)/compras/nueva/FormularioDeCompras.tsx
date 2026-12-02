'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, ShoppingCart } from 'lucide-react';
import { useFieldArray, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { esquemaCompras, type DatosDeCompras } from '@/lib/compras/esquemas';
import type { FormaParaComprar } from '@/lib/compras/formas';
import { compraNueva, totalDeLasCompras, type Debe } from '@/lib/compras/nueva';
import { formatearPesos } from '@/lib/plata';
import { CompraDeUnProveedor, type Opcion } from './CompraDeUnProveedor';
import { useCargarCompras } from './useCargarCompras';

type Props = {
  inicial: DatosDeCompras;
  proveedores: Opcion[];
  formas: FormaParaComprar[];
  /** Las compras en las que te deben algo: se recuerdan al elegir el proveedor (pedido 203). */
  aFavor: Debe[];
  hoy: string;
};

/** Lo que va a quedar, mientras se carga: la base lo calcula igual al guardar. */
function Resumen({ formulario }: { formulario: UseFormReturn<DatosDeCompras> }) {
  const compras = useWatch({ control: formulario.control, name: 'compras' }) ?? [];
  const cuantas = compras.length;
  return (
    <VistaPrevia
      icono={ShoppingCart}
      titulo={formatearPesos(totalDeLasCompras(compras))}
      nota="Total de la carga"
    >
      <p>
        {cuantas === 1
          ? 'Un proveedor: queda una compra.'
          : `${cuantas} proveedores: queda una compra por cada uno.`}
      </p>
      <p>Pagada, va a Pagados; con fecha de pago, a Próximos pagos de Gastos.</p>
    </VistaPrevia>
  );
}

/** Una compra a uno o más proveedores (pedido 199): cada uno con sus artículos y su pago. */
export function FormularioDeCompras({ inicial, proveedores, formas, aFavor, hoy }: Props) {
  const formulario = useForm<DatosDeCompras>({
    resolver: zodResolver(esquemaCompras),
    defaultValues: inicial,
  });
  const compras = useFieldArray({ control: formulario.control, name: 'compras' });
  const carga = useCargarCompras();
  const otroProveedor = () => compras.append(compraNueva(hoy, formas, crypto.randomUUID()));
  const quitar = (indice: number) =>
    compras.fields.length > 1 ? () => compras.remove(indice) : null;
  return (
    <form onSubmit={formulario.handleSubmit(carga.enviar)} noValidate className={CLASES_DE_GRILLA}>
      <div className="space-y-4 md:col-span-6 xl:col-span-8">
        {compras.fields.map((campo, indice) => (
          <CompraDeUnProveedor
            key={campo.id}
            formulario={formulario}
            indice={indice}
            proveedores={proveedores}
            formas={formas}
            aFavor={aFavor}
            hoy={hoy}
            quitar={quitar(indice)}
          />
        ))}
        <Boton icono={Plus} onClick={otroProveedor}>
          Agregar otro proveedor
        </Boton>
      </div>
      <Costado
        titulo="Resumen"
        icono={ShoppingCart}
        tono="bien"
        vista={<Resumen formulario={formulario} />}
        mensaje={carga.mensaje}
        enviando={carga.enviando}
        texto="Cargar compra"
        cancelar="/admin/compras"
      />
    </form>
  );
}
