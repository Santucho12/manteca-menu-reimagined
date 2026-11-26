import { Package, Plus } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { FilasPlegables } from '@/components/bento/FilasPlegables';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import type { UltimoPagado } from '@/lib/compras/formas';
import { contenidoParaEditar } from '@/lib/materia-prima/esquemas';
import { textoDeUnidad } from '@/lib/materia-prima/pantalla';
import { claveDePrecio, precioQueSeVe, textoDelPrecio } from '@/lib/materia-prima/precios';
import { formatearPesos } from '@/lib/plata';
import type { UnionDelProveedor } from '@/lib/proveedores/uniones';

type Props = {
  proveedorId: string;
  uniones: UnionDelProveedor[];
  precios: Map<string, UltimoPagado>;
};

function FilaDeUnion({
  u,
  proveedorId,
  precios,
}: Omit<Props, 'uniones'> & { u: UnionDelProveedor }) {
  const precio = precioQueSeVe(
    u.referenciaCentavos,
    precios.get(claveDePrecio(u.formaId, proveedorId)),
  );
  const trae = `Trae ${contenidoParaEditar(u.contenido)} ${textoDeUnidad(u.unidad).toLowerCase()}`;
  return (
    <Fila
      href={`/admin/proveedores/${proveedorId}/lo-que-le-compras/${u.unionId}`}
      apagada={!u.activo}
      ficha={<Ficha icono={Package} tono={u.activo ? 'naranja' : 'apagado'} />}
      titulo={`${u.insumo} · ${u.comoSeCompra}`}
      detalle={u.activo ? trae : `${trae} · Ya no se le compra`}
      chips={
        <Chip tono={precio.origen === 'compra' ? 'bien' : precio.origen ? 'apagado' : 'mal'}>
          {textoDelPrecio(precio)}
        </Chip>
      }
      derecha={
        precio.centavos === null ? undefined : <Monto valor={formatearPesos(precio.centavos)} />
      }
    />
  );
}

/**
 * Lo que se le compra a este proveedor, cada cosa con su precio: el de la última compra o, si
 * todavía no se le compró, el de referencia (Santiago, 2026-11-24, pedido 114).
 */
export function LoQueLeCompras({
  proveedorId,
  uniones,
  precios,
  puedeSumar,
}: Props & { puedeSumar: boolean }) {
  return (
    <Bloque
      lleno
      titulo="Qué le comprás"
      nota="Cada insumo en la presentación que te lo vende y a cuánto. Tocá uno para cambiar su precio."
      icono={Package}
      tono="naranja"
      accion={
        puedeSumar ? (
          <BotonEnlace
            href={`/admin/proveedores/${proveedorId}/lo-que-le-compras/nuevo`}
            icono={Plus}
            tamano="chico"
          >
            Agregar
          </BotonEnlace>
        ) : undefined
      }
    >
      {uniones.length === 0 ? (
        <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 md:mx-7">
          {puedeSumar
            ? 'Todavía no le sumaste nada. Tocá Agregar y elegí qué le comprás y a cuánto.'
            : 'No le sumaste nada.'}
        </p>
      ) : (
        <FilasPlegables etiqueta="Qué le comprás">
          {uniones.map((u) => (
            <FilaDeUnion key={u.unionId} u={u} proveedorId={proveedorId} precios={precios} />
          ))}
        </FilasPlegables>
      )}
    </Bloque>
  );
}
