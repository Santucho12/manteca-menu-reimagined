import { HistorialDeEdiciones } from '@/components/bento/HistorialDeEdiciones';
import type { EdicionDeVenta } from '@/lib/ventas/historialDeEdiciones';
import { Boxes, Package, Pencil, Percent, type LucideIcon } from 'lucide-react';
import { Bloque } from '@/components/bento/Grilla';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { Chip, Dato, Datos } from '@/components/bento/Pildoras';
import { fechaYHora } from '@/lib/auditoria/textos';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';
import type { Venta } from '@/lib/ventas/consultas';
import { estadoDeVenta, totalSinDescuento } from '@/lib/ventas/pantalla';
import { precioPorCantidad, textoDelDescuento } from '@/lib/ventas/porCantidad';
import { cantidadParaMostrar } from '@/lib/ventas/renglones';
import { ChipsDeMedios } from '../PiezasDeVentas';

function Producto({ r, porCantidad }: { r: Venta['renglones'][number]; porCantidad: boolean }) {
  return (
    <li className="flex items-center gap-4 rounded-[20px] px-3 py-3 hover:bg-slate-50">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-violet-50 font-display text-base font-bold tabular-nums text-violet-700">
        {cantidadParaMostrar(r.cantidad)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-slate-900">{r.descripcion}</p>
        <p className="text-[13px] text-slate-500 tabular-nums">
          {formatearPesos(r.precio_unitario_centavos)} c/u
          {r.precio_cambiado ? (
            <span className="ml-1.5 font-semibold text-violet-700">· precio a mano</span>
          ) : null}
        </p>
      </div>
      {porCantidad ? (
        <Chip tono="bien">por cantidad</Chip>
      ) : (
        <span className="font-display text-[17px] font-bold tabular-nums">
          {formatearPesos(r.subtotal_centavos)}
        </span>
      )}
    </li>
  );
}

type Renglon = Venta['renglones'][number];

// Lo que llevó, en columnas: el producto, cuántos, a cuánto y lo que suma (o por cantidad).
const columnas = (porCantidad: Set<string>): Columna<Renglon>[] => [
  {
    titulo: 'Producto',
    ancho: 'minmax(0,2.2fr)',
    celda: (r) => (
      <span className="min-w-0 leading-tight">
        <span className="block truncate">{r.descripcion}</span>
        {r.precio_cambiado ? (
          <span className="block text-xs font-semibold text-violet-700">precio a mano</span>
        ) : null}
      </span>
    ),
  },
  {
    titulo: 'Cantidad',

    celda: (r) => <span className="tabular-nums">{cantidadParaMostrar(r.cantidad)}</span>,
  },
  {
    titulo: 'Precio',

    celda: (r) => (
      <span className="tabular-nums">{formatearPesos(r.precio_unitario_centavos)}</span>
    ),
  },
  {
    titulo: 'Subtotal',

    celda: (r) =>
      porCantidad.has(r.id) ? (
        <Chip tono="bien">por cantidad</Chip>
      ) : (
        <span className="font-semibold tabular-nums text-slate-900">
          {formatearPesos(r.subtotal_centavos)}
        </span>
      ),
  },
];

function Nota({
  tono,
  icono: Icono,
  children,
}: {
  tono: string;
  icono: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'mx-3 flex items-start justify-between gap-3 rounded-[20px] px-4 py-3 text-sm md:mx-4',
        tono,
      )}
    >
      <Icono size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Lo que llevó, como en un ticket: los productos, lo cobrado por cantidad y el descuento. */
export function LoQueLlevo({ venta }: { venta: Venta }) {
  const cantidad = precioPorCantidad(venta.renglones);
  return (
    <Bloque
      lleno
      ancho="dosTercios"
      titulo="Lo que llevó"
      nota={`${venta.renglones.length} ${venta.renglones.length === 1 ? 'producto' : 'productos'}`}
      icono={Package}
      tono="violeta"
    >
      {venta.renglones.length === 0 ? (
        <p className="px-7 pb-6 text-sm text-slate-500">
          Vino de Fudo sin detalle de productos: solo el total.
        </p>
      ) : (
        <Tabla
          etiqueta="Productos"
          filas={venta.renglones}
          clave={(r) => r.id}
          columnas={columnas(cantidad.ids)}
          tarjeta={(r) => <Producto r={r} porCantidad={cantidad.ids.has(r.id)} />}
        />
      )}
      <div className="mt-3 space-y-2 pb-3">
        {cantidad.ids.size > 0 ? (
          <Nota tono="bg-emerald-50 text-emerald-800" icono={Boxes}>
            <span className="flex justify-between gap-3">
              <strong>
                Precio por cantidad · ahorró {formatearPesos(cantidad.ahorroCentavos)}
              </strong>
              <span className="font-bold tabular-nums">
                {formatearPesos(cantidad.cobradoCentavos)}
              </span>
            </span>
          </Nota>
        ) : null}
        {venta.motivo_precio ? (
          <Nota tono="bg-violet-50 text-violet-800" icono={Pencil}>
            <strong>Precio a mano.</strong> {venta.motivo_precio}
          </Nota>
        ) : null}
        {venta.descuento_centavos > 0 ? (
          <Nota tono="bg-rose-50 text-rose-700" icono={Percent}>
            <span className="flex justify-between gap-3">
              <strong>
                {textoDelDescuento(
                  venta.descuento_centavos,
                  venta.descuento_porcentaje,
                  venta.descuento_tipo,
                )}
              </strong>
              <span className="font-bold tabular-nums">
                − {formatearPesos(venta.descuento_centavos)}
              </span>
            </span>
            {venta.motivo_descuento ? (
              <span className="block text-xs">{venta.motivo_descuento}</span>
            ) : null}
          </Nota>
        ) : null}
      </div>
    </Bloque>
  );
}

/** El total, protagonista, del color de la venta: verde si cuenta, gris si se anuló. */
export function TotalDeLaVenta({ venta }: { venta: Venta }) {
  const cuenta = !venta.anulado && venta.estado === 'cerrada';
  const antes = totalSinDescuento(venta);
  return (
    <div
      className={cn(
        'rounded-[28px] p-7 text-white shadow-[0_24px_50px_-24px_rgba(15,23,42,0.55)]',
        cuenta
          ? 'bg-gradient-to-br from-emerald-500 to-emerald-700'
          : 'bg-gradient-to-br from-slate-400 to-slate-600',
      )}
    >
      <p className="text-[13px] font-medium text-white/80">Total cobrado</p>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
        {/* Con descuento, lo que sumaba va tachado al lado (Santiago, 2026-11-21). */}
        {cuenta && antes !== null ? (
          <s className="text-xl tabular-nums text-white/70">
            <span className="sr-only">Sin descuento: </span>
            {formatearPesos(antes)}
          </s>
        ) : null}
        <p
          className={cn(
            'font-display text-[44px] font-bold leading-none tracking-tight tabular-nums',
            !cuenta && 'line-through',
          )}
        >
          {formatearPesos(venta.total_centavos)}
        </p>
      </div>
      <p className="mt-3 text-[13px] text-white/85">{estadoDeVenta(venta)}</p>
    </div>
  );
}

/** Lo demás de la venta, de arriba abajo. */
export function DatosDeLaVenta({
  venta,
  pie,
  ediciones,
}: {
  venta: Venta;
  pie: React.ReactNode;
  ediciones: EdicionDeVenta[];
}) {
  return (
    <Bloque titulo="Datos">
      <Datos>
        <Dato titulo="Cobrado con">
          <span className="flex flex-col items-end gap-1.5">
            {venta.pagos.map((p) => (
              <span key={p.medio} className="flex items-center gap-2">
                <ChipsDeMedios medios={[p.medio]} />
                {venta.pagos.length > 1 ? (
                  <span className="tabular-nums">{formatearPesos(p.monto_centavos)}</span>
                ) : null}
              </span>
            ))}
          </span>
        </Dato>
        <Dato titulo="Tipo de venta">{venta.canal ?? '—'}</Dato>
        {venta.editada && venta.fecha_edicion ? (
          <Dato titulo="Editada">
            <span className="flex flex-col items-end">
              {fechaYHora(venta.fecha_edicion)} · {venta.motivo_edicion}
              <HistorialDeEdiciones ediciones={ediciones} />
            </span>
          </Dato>
        ) : null}
        {venta.comentario ? (
          <Dato titulo="Comentario">
            <span className="whitespace-pre-line font-normal">{venta.comentario}</span>
          </Dato>
        ) : null}
      </Datos>
      {pie}
    </Bloque>
  );
}
