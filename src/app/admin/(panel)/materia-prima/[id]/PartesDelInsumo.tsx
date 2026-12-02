import { BookOpen, Plus, ShoppingCart, Truck } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { FilasPlegables } from '@/components/bento/FilasPlegables';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import type { CompraDelInsumo } from '@/lib/compras/delInsumo';
import { enlaceDeLaCompra } from '@/lib/compras/destino';
import type { UltimoPagado } from '@/lib/compras/formas';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { rutaDeLaForma, rutaParaSumarFormas } from '@/lib/materia-prima/alta';
import type { FormaDeCompra, Insumo } from '@/lib/materia-prima/consultas';
import { contenidoParaEditar } from '@/lib/materia-prima/esquemas';
import { textoDeUnidad } from '@/lib/materia-prima/pantalla';
import { claveDePrecio, precioQueSeVe, textoDelPrecio } from '@/lib/materia-prima/precios';
import type { UsoDelInsumo } from '@/lib/materia-prima/usos';
import { formatearPesos } from '@/lib/plata';
import { QuitarForma } from './QuitarForma';

const Vacio = ({ children }: { children: string }) => (
  <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 md:mx-7">
    {children}
  </p>
);

type Precios = Map<string, UltimoPagado>;

// Pedir arranca una compra con ese proveedor y esa forma (pedido 199). Por encima del enlace de la
// fila, para poder tocarlo.
const Pedir = ({ proveedorId, formaId }: { proveedorId: string; formaId: string }) => (
  <span className="relative z-10">
    <BotonEnlace
      href={`/admin/compras/nueva?proveedor=${proveedorId}&forma=${formaId}`}
      icono={ShoppingCart}
      tamano="chico"
    >
      Pedir
    </BotonEnlace>
  </span>
);

// Cada proveedor que la vende, con lo que sale y de dónde: la última compra o la referencia.
function QuienLaVende({ forma, precios }: { forma: FormaDeCompra; precios: Precios }) {
  const activos = forma.proveedores.filter((p) => p.activo);
  if (activos.length === 0) {
    return <Chip tono="naranja">Ningún proveedor: sumalo desde Proveedores</Chip>;
  }
  return (
    <>
      {activos.map((p) => {
        const precio = precioQueSeVe(
          p.referenciaCentavos,
          precios.get(claveDePrecio(forma.id, p.proveedorId)),
        );
        const monto = precio.centavos === null ? '' : ` · ${formatearPesos(precio.centavos)}`;
        return (
          // Lo largo baja de renglón: en uno solo pasaba el borde de la tarjeta (pedido 206).
          <span key={p.unionId} className="inline-flex max-w-full flex-wrap items-center gap-1.5">
            <Chip
              tono={precio.origen === 'compra' ? 'bien' : 'apagado'}
              className="max-w-full whitespace-normal"
            >
              {p.proveedor}
              {monto} · {textoDelPrecio(precio)}
            </Chip>
            {forma.activo ? <Pedir proveedorId={p.proveedorId} formaId={forma.id} /> : null}
          </span>
        );
      })}
    </>
  );
}

// Desde Editar, sumar o abrir una forma vuelve a Editar (Santiago, 2026-11-24).
type PropsDeFormas = { insumo: Insumo; precios: Precios; desde?: 'editar' };

/** En qué presentaciones llega y quién vende cada una, con su precio (pedido 114). */
export function FormasDelInsumo({ insumo, precios, desde }: PropsDeFormas) {
  const unidad = textoDeUnidad(insumo.unidad_de_uso).toLowerCase();
  return (
    <Bloque
      lleno
      titulo="Cómo se compra"
      nota={
        desde
          ? 'Tocá una para cambiarla, o el tacho para quitarla. Quién la vende se suma desde Proveedores.'
          : 'Tocá una para cambiarla o desactivarla. Quién la vende se suma desde Proveedores.'
      }
      icono={Truck}
      tono="naranja"
      accion={
        <BotonEnlace href={rutaParaSumarFormas(insumo.id, desde)} icono={Plus} tamano="chico">
          Agregar
        </BotonEnlace>
      }
    >
      {insumo.formas.length === 0 ? (
        <Vacio>Todavía no tiene formas de compra. Sumá una con Agregar.</Vacio>
      ) : (
        <FilasPlegables etiqueta="Formas de compra">
          {insumo.formas.map((forma) => (
            <Fila
              key={forma.id}
              href={rutaDeLaForma(insumo.id, forma.id, desde)}
              apagada={!forma.activo}
              ficha={<Ficha icono={ShoppingCart} tono={forma.activo ? 'naranja' : 'apagado'} />}
              titulo={forma.como_se_compra}
              detalle={`Trae ${contenidoParaEditar(forma.contenido)} ${unidad}`}
              chips={<QuienLaVende forma={forma} precios={precios} />}
              acciones={
                desde ? (
                  <QuitarForma id={forma.id} nombre={forma.como_se_compra} activo={forma.activo} />
                ) : undefined
              }
            />
          ))}
        </FilasPlegables>
      )}
    </Bloque>
  );
}

/** Las últimas compras que lo trajeron: a quién y a cuánto. */
export function ComprasDelInsumo({ compras }: { compras: CompraDelInsumo[] }) {
  return (
    <Bloque lleno titulo="Últimas compras" icono={ShoppingCart} tono="bien">
      {compras.length === 0 ? (
        <Vacio>Todavía no se compró.</Vacio>
      ) : (
        <FilasPlegables etiqueta="Últimas compras">
          {compras.map((c) => (
            <Fila
              key={`${c.compraId}-${c.comoSeCompra}`}
              href={enlaceDeLaCompra(c.compraId)}
              ficha={<Ficha arriba={fechaParaMostrar(c.fecha).slice(0, 5)} tono="bien" />}
              titulo={c.proveedor}
              detalle={`${contenidoParaEditar(c.cantidad)} × ${c.comoSeCompra}`}
              derecha={<Monto valor={formatearPesos(c.precioCentavos)} nota="cada una" />}
            />
          ))}
        </FilasPlegables>
      )}
    </Bloque>
  );
}

/** Los productos cuya receta lo usa: si cambia su precio, cambia el costo de estos. */
export function RecetasDelInsumo({ usos }: { usos: UsoDelInsumo[] }) {
  return (
    <Bloque lleno titulo="Recetas que lo usan" icono={BookOpen} tono="violeta">
      {usos.length === 0 ? (
        <Vacio>Ninguna receta lo usa todavía.</Vacio>
      ) : (
        <FilasPlegables etiqueta="Recetas que lo usan">
          {usos.map((uso) => (
            <Fila
              key={uso.recetaId}
              href={`/admin/costos/productos/${uso.productoId}`}
              ficha={<Ficha icono={BookOpen} tono="violeta" />}
              titulo={uso.producto}
              detalle={
                uso.presentacion ? `Receta propia de ${uso.presentacion}` : 'Receta del producto'
              }
            />
          ))}
        </FilasPlegables>
      )}
    </Bloque>
  );
}
