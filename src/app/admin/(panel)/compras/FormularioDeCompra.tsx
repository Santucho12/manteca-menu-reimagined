'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CreditCard, ShoppingCart, Truck } from 'lucide-react';
import { Controller, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { Entrada, Lista } from '@/components/bento/Campos';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { FechaConAtajos, Opciones } from '@/components/bento/Formulario';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { esquemaCompra, MEDIOS_DE_COMPRA, type DatosDeCompra } from '@/lib/compras/esquemas';
import type { FormaParaComprar } from '@/lib/compras/formas';
import { formasDelProveedor, totalDeLaCompra } from '@/lib/compras/pantalla';
import { nombreDeMedio } from '@/lib/gastos/pantalla';
import { centavosDeMonto } from '@/lib/gastos/plata';
import { contenidoDeTexto } from '@/lib/materia-prima/esquemas';
import { formatearPesos } from '@/lib/plata';
import { sumarDias } from '@/lib/reportes/periodos';
import { recibirCompraDesdeElPanel } from './acciones';
import { Renglones } from './Renglones';
import { useCargarCompra } from './useCargarCompra';

type Opcion = { valor: string; texto: string };
type Formulario = UseFormReturn<DatosDeCompra>;
type Props = {
  inicial: DatosDeCompra;
  proveedores: Opcion[];
  formas: FormaParaComprar[];
  hoy: string;
};

const PAGOS = [
  { valor: 'pagada', texto: 'Ya la pagué' },
  { valor: 'por_pagar', texto: 'Queda por pagar' },
];
const MEDIOS = MEDIOS_DE_COMPRA.map((m) => ({ valor: m, texto: nombreDeMedio(m) }));
const atajos = (hoy: string) => [
  { texto: 'Hoy', fecha: hoy },
  { texto: 'Ayer', fecha: sumarDias(hoy, -1) },
];

/** Quién la trajo, cuándo y con qué factura. */
function LaCompra({
  formulario,
  proveedores,
  hoy,
}: {
  formulario: Formulario;
  proveedores: Opcion[];
  hoy: string;
}) {
  const { register, control, formState } = formulario;
  const errores = formState.errors;
  return (
    <Bloque titulo="La compra" icono={Truck} tono="violeta">
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Lista
            id="proveedor"
            etiqueta="Proveedor"
            opciones={proveedores}
            error={errores.proveedorId?.message}
            {...register('proveedorId')}
          />
          <Entrada
            id="factura"
            etiqueta="Factura"
            ayuda="Opcional."
            error={errores.factura?.message}
            {...register('factura')}
          />
        </div>
        <Controller
          control={control}
          name="fecha"
          render={({ field }) => (
            <FechaConAtajos
              id="fecha"
              etiqueta="Día que llegó"
              valor={field.value}
              alCambiar={field.onChange}
              hasta={hoy}
              atajos={atajos(hoy)}
              error={errores.fecha?.message}
            />
          )}
        />
      </div>
    </Bloque>
  );
}

/** Si ya se pagó (con qué y cuándo) o queda por pagar (cuándo vence), y los otros cargos. */
function Pago({ formulario, hoy }: { formulario: Formulario; hoy: string }) {
  const { register, control, formState } = formulario;
  const errores = formState.errors;
  const pagada = useWatch({ control, name: 'pago' }) === 'pagada';
  return (
    <Bloque titulo="El pago" icono={CreditCard} tono="bien">
      <div className="space-y-5">
        <Controller
          control={control}
          name="pago"
          render={({ field }) => (
            <Opciones
              nombre="pago"
              etiqueta="¿Ya la pagaste?"
              opciones={PAGOS}
              valor={field.value}
              alCambiar={field.onChange}
            />
          )}
        />
        {pagada ? (
          <>
            <Controller
              control={control}
              name="medio"
              render={({ field }) => (
                <Opciones
                  nombre="medio"
                  etiqueta="Cómo la pagaste"
                  opciones={MEDIOS}
                  valor={field.value}
                  alCambiar={field.onChange}
                />
              )}
            />
            <Controller
              control={control}
              name="fechaDePago"
              render={({ field }) => (
                <FechaConAtajos
                  id="fecha-de-pago"
                  etiqueta="Día del pago"
                  valor={field.value}
                  alCambiar={field.onChange}
                  hasta={hoy}
                  atajos={atajos(hoy)}
                  error={errores.fechaDePago?.message}
                />
              )}
            />
          </>
        ) : (
          <Controller
            control={control}
            name="vencimiento"
            render={({ field }) => (
              <FechaConAtajos
                id="vencimiento"
                etiqueta="Vence el"
                valor={field.value}
                alCambiar={field.onChange}
                error={errores.vencimiento?.message}
              />
            )}
          />
        )}
        <Entrada
          id="otros-cargos"
          etiqueta="Otros cargos"
          prefijo="$"
          inputMode="decimal"
          ayuda="Flete, envío: lo que suma aparte de los artículos."
          error={errores.otrosCargos?.message}
          {...register('otrosCargos')}
        />
      </div>
    </Bloque>
  );
}

/** El total que va a quedar, mientras se carga: la base lo calcula igual al guardar. */
function Total({ formulario }: { formulario: Formulario }) {
  const [renglones, otros, pago] = useWatch({
    control: formulario.control,
    name: ['renglones', 'otrosCargos', 'pago'],
  });
  const filas = (renglones ?? []).map((r) => ({
    cantidad: contenidoDeTexto(r.cantidad) ?? 0,
    precioCentavos: centavosDeMonto(r.precio) ?? 0,
  }));
  const total = totalDeLaCompra(filas, centavosDeMonto(otros ?? '') ?? 0);
  return (
    <VistaPrevia icono={ShoppingCart} titulo={formatearPesos(total)} nota="Total de la compra">
      <p>{filas.length === 1 ? '1 artículo' : `${filas.length} artículos`}</p>
      <p>
        {pago === 'pagada'
          ? 'Queda como gasto pagado de Mercadería.'
          : 'Queda por pagar, en Próximos pagos de Gastos.'}
      </p>
    </VistaPrevia>
  );
}

/** Lo que llegó, a qué precio, y si ya se pagó o queda por pagar. */
export function FormularioDeCompra({ inicial, proveedores, formas, hoy }: Props) {
  const carga = useCargarCompra(recibirCompraDesdeElPanel);
  const formulario = useForm<DatosDeCompra>({
    resolver: zodResolver(esquemaCompra),
    defaultValues: inicial,
  });
  const proveedorId = useWatch({ control: formulario.control, name: 'proveedorId' });
  return (
    <form onSubmit={formulario.handleSubmit(carga.enviar)} noValidate className={CLASES_DE_GRILLA}>
      <div className="space-y-4 md:col-span-6 xl:col-span-8">
        <LaCompra formulario={formulario} proveedores={proveedores} hoy={hoy} />
        <Renglones
          formulario={formulario as never}
          formas={formasDelProveedor(formas, proveedorId)}
          conPrecio
          sinProveedor={proveedorId === ''}
        />
        <Pago formulario={formulario} hoy={hoy} />
      </div>
      <Costado
        titulo="Resumen"
        icono={ShoppingCart}
        tono="bien"
        vista={<Total formulario={formulario} />}
        mensaje={carga.mensaje}
        enviando={carga.enviando}
        texto={inicial.compraId ? 'Recibir el pedido' : 'Cargar compra'}
        cancelar="/admin/compras"
      />
    </form>
  );
}
