import { randomUUID } from 'node:crypto';
import { todas } from '../src/lib/supabase/todas';
import { borrarCierres, sembrarCierre } from './cierres-de-prueba';
import { clienteSecretoDePruebas } from './clientes';
import { idDeCuentaDePrueba } from './consultas-de-prueba';
import {
  borrarGastos,
  idDeCategoria,
  pagarComoAdmin,
  sembrarGasto,
  sembrarPorPagar,
} from './gastos-de-prueba';
import { borrarFilas } from './limpieza';
import { idDelLocalPrincipal } from './locales';
import { borrarInsumos, sembrarFormaDeCompra, sembrarInsumo } from './materia-prima-de-prueba';
import { borrarProveedores, sembrarProveedor } from './proveedores-de-prueba';

export type RenglonDeCompra = {
  forma_de_compra_id: string;
  cantidad: number;
  precio_unitario_centavos?: number;
};

/** Lo que crea una prueba de compras, para borrarlo al final en el orden que piden las FK. */
export class SiembraDeCompras {
  insumos: string[] = [];
  proveedores: string[] = [];
  gastos: string[] = [];
  porPagar: string[] = [];
  cierres: string[] = [];

  async proveedor(semilla: Parameters<typeof sembrarProveedor>[0] = {}) {
    const proveedor = await sembrarProveedor(semilla);
    this.proveedores.push(proveedor.id);
    return proveedor;
  }

  /** Un insumo en gramos con la bolsa de 25 kg de este proveedor ($32.000 de referencia). */
  async forma(proveedorId: string | null, otroLocal = false) {
    const insumo = await sembrarInsumo({ otroLocal });
    this.insumos.push(insumo.id);
    const id = await sembrarFormaDeCompra({
      insumoId: insumo.id,
      localId: insumo.local_id,
      proveedorId,
    });
    return { id, insumoId: insumo.id };
  }

  async borrar() {
    await borrarComprasDe(this.proveedores);
    await borrarGastos({ gastos: this.gastos, porPagar: this.porPagar });
    await borrarCierres(this.cierres);
    await borrarInsumos(this.insumos);
    await borrarProveedores(this.proveedores);
  }

  /**
   * Un gasto de caja de un cierre, de este monto: "Sin clasificar", como los de antes del pedido
   * 105, o de la categoria que eligio la caja.
   */
  async gastoDeCaja(montoCentavos: number, fecha: string, categoriaId?: string) {
    const local = await idDelLocalPrincipal(clienteSecretoDePruebas());
    const cierre = await sembrarCierre();
    this.cierres.push(cierre.id);
    const sinClasificar = await sinClasificarDe(local);
    const categoria = categoriaId ?? sinClasificar;
    const { data, error } = await clienteSecretoDePruebas()
      .from('gastos')
      .insert(filaDeCaja(local, cierre.id, categoria, montoCentavos, fecha))
      .select('id')
      .single();
    if (error) throw new Error(`No pude sembrar el gasto de caja: ${error.message}`);
    this.gastos.push(data.id);
    return { id: data.id, sinClasificar };
  }

  /** Un gasto de Mercaderia cargado a mano, pagado por transferencia. */
  async gastoDeMercaderia(proveedorId: string, montoCentavos: number, fecha: string) {
    const { id } = await sembrarGasto({
      categoria: 'Mercadería',
      proveedorId,
      montoCentavos,
      fecha,
    });
    this.gastos.push(id);
    return id;
  }

  /** Un gasto de Mercaderia que la caja anoto en el turno y que todavia no tiene cierre. */
  async gastoAnotado(montoCentavos: number, fecha: string) {
    const secreto = clienteSecretoDePruebas();
    const { data, error } = await secreto
      .from('gastos')
      .insert({
        ...filaDeCaja(await idDelLocalPrincipal(secreto), null, '', montoCentavos, fecha),
        categoria_id: await idDeCategoria('Mercadería'),
        turno: 1,
        anotado_en_el_turno: true,
        creado_por: await idDeCuentaDePrueba('caja'),
      })
      .select('id')
      .single();
    if (error) throw new Error(`No pude sembrar el gasto anotado: ${error.message}`);
    this.gastos.push(data.id);
    return data.id;
  }

  /** Algo de Mercaderia por pagar que el admin ya pago. */
  async pagoDePorPagar(proveedorId: string, montoCentavos: number, fecha: string) {
    const categoriaId = await idDeCategoria('Mercadería');
    const { id: porPagarId } = await sembrarPorPagar({ categoriaId, proveedorId, montoCentavos });
    this.porPagar.push(porPagarId);
    const { data, error } = await pagarComoAdmin(porPagarId, { fecha, montoCentavos, categoriaId });
    if (error) throw new Error(`No pude pagar lo por pagar: ${error.message}`);
    this.gastos.push(data.id);
    return { gastoId: data.id, porPagarId };
  }
}

function filaDeCaja(
  local: string,
  cierre: string | null,
  categoria: string,
  monto: number,
  fecha: string,
) {
  return {
    local_id: local,
    fecha,
    categoria_id: categoria,
    monto_centavos: monto,
    medio_de_pago: 'efectivo_caja' as const,
    cierre_id: cierre,
    descripcion: 'Harina',
  };
}

async function sinClasificarDe(local: string): Promise<string> {
  const { data } = await clienteSecretoDePruebas()
    .from('categorias_de_gasto')
    .select('id')
    .eq('local_id', local)
    .eq('nombre', 'Sin clasificar')
    .single();
  return data!.id;
}

export const unaClave = () => randomUUID();

type TablaDeCompras = 'compras' | 'renglones_de_compra' | 'gastos' | 'gastos_por_pagar';

// De a tandas: una compra con más de mil renglones dejaba restos (pedido 238).
async function idsPor(tabla: TablaDeCompras, columna: string, valores: string[]) {
  const leer = () => clienteSecretoDePruebas().from(tabla).select('id');
  const filas = await todas<{ id: string }>((desde, hasta) =>
    leer()
      .in(columna as never, valores as never)
      .order('id')
      .range(desde, hasta),
  );
  return filas.map((fila) => fila.id);
}

/** Los gastos y lo por pagar de esas compras y de esos proveedores: pagos, notas y restos. */
async function pagosDe(proveedores: string[], compras: string[]) {
  const deudas = await Promise.all([
    idsPor('gastos_por_pagar', 'compra_id', compras),
    idsPor('gastos_por_pagar', 'proveedor_id', proveedores),
  ]);
  const porPagar = [...new Set(deudas.flat())];
  const gastos = await Promise.all([
    idsPor('gastos', 'compra_id', compras),
    idsPor('gastos', 'nota_de_la_compra', compras),
    idsPor('gastos', 'proveedor_id', proveedores),
    idsPor('gastos', 'por_pagar_id', porPagar),
  ]);
  return { porPagar, gastos: [...new Set(gastos.flat())] };
}

/** Borra las compras y los gastos de estos proveedores, en el orden que piden las FK. */
export async function borrarComprasDe(proveedores: string[]): Promise<void> {
  if (proveedores.length === 0) return;
  const compras = await idsPor('compras', 'proveedor_id', proveedores);
  const renglones = await idsPor('renglones_de_compra', 'compra_id', compras);
  const { gastos, porPagar } = await pagosDe(proveedores, compras);
  // La compra y su gasto se apuntan entre sí: primero se sueltan.
  const sueltas = { gasto_id: null, por_pagar_id: null };
  const { error } = await clienteSecretoDePruebas()
    .from('compras')
    .update(sueltas)
    .in('id', compras);
  if (error) throw new Error(`No pude soltar las compras de sus gastos: ${error.message}`);
  await borrarFilas('gastos', 'id', gastos);
  // Lo que falta de un pago en parte apunta a lo primero que se debía: va antes.
  await borrarFilas('gastos_por_pagar', 'original_id', porPagar);
  await borrarFilas('gastos_por_pagar', 'id', porPagar);
  await borrarFilas('renglones_de_compra', 'id', renglones);
  await borrarFilas('compras', 'id', compras);
  const todos = [...compras, ...renglones, ...gastos, ...porPagar];
  await borrarFilas('auditoria', 'registro_id', todos);
}
