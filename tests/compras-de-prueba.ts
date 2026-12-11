import { randomUUID } from 'node:crypto';
import { borrarCierres, sembrarCierre } from './cierres-de-prueba';
import { clienteSecretoDePruebas } from './clientes';
import { idDeCuentaDePrueba } from './consultas-de-prueba';
import { idDeCategoria, pagarComoAdmin, sembrarGasto, sembrarPorPagar } from './gastos-de-prueba';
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
    const secreto = clienteSecretoDePruebas();
    // Las notas de crédito apuntan al proveedor y a la compra: van antes (pedido 220).
    const notas = await secreto
      .from('gastos')
      .select('id')
      .in('proveedor_id', this.proveedores)
      .or('es_nota_de_credito.eq.true,credito_usado_centavos.gt.0');
    this.gastos.push(...(notas.data ?? []).map((n) => n.id));
    await secreto.from('gastos').delete().in('id', this.gastos);
    await borrarComprasDe(this.proveedores);
    await secreto.from('gastos').delete().in('id', this.gastos);
    await secreto.from('gastos_por_pagar').delete().in('id', this.porPagar);
    await secreto
      .from('auditoria')
      .delete()
      .in('registro_id', [...this.gastos, ...this.porPagar]);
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

async function ids(tabla: 'compras' | 'renglones_de_compra', columna: string, valores: string[]) {
  const { data } = await clienteSecretoDePruebas().from(tabla).select('id').in(columna, valores);
  return (data ?? []).map((fila) => fila.id);
}

async function idsDe(tabla: 'gastos' | 'gastos_por_pagar', compras: string[]) {
  const { data } = await clienteSecretoDePruebas()
    .from(tabla)
    .select('id')
    .in('compra_id', compras);
  return (data ?? []).map((fila) => fila.id);
}

async function idsPor(tabla: 'gastos' | 'gastos_por_pagar', columna: string, valores: string[]) {
  const { data } = await clienteSecretoDePruebas()
    .from(tabla)
    .select('id')
    .in(columna as never, valores);
  return (data ?? []).map((fila) => fila.id);
}

/** Lo que quedó por pagar aparte de esos gastos (pedido 190), con sus pagos: lo borra y dice qué. */
async function borrarLoQueQuedoAparte(gastos: string[]): Promise<string[]> {
  const secreto = clienteSecretoDePruebas();
  const aparte = await idsPor('gastos_por_pagar', 'diferencia_de', gastos);
  const pagos = await idsPor('gastos', 'por_pagar_id', aparte);
  await secreto.from('gastos').delete().in('id', pagos);
  await secreto.from('gastos_por_pagar').delete().in('id', aparte);
  return [...aparte, ...pagos];
}

/** Borra las compras de estos proveedores con sus renglones, sus gastos, lo por pagar y la auditoria. */
export async function borrarComprasDe(proveedores: string[]): Promise<void> {
  if (proveedores.length === 0) return;
  const secreto = clienteSecretoDePruebas();
  const compras = await ids('compras', 'proveedor_id', proveedores);
  const renglones = await ids('renglones_de_compra', 'compra_id', compras);
  const gastos = await idsDe('gastos', compras);
  const porPagar = await idsDe('gastos_por_pagar', compras);
  const pagos = await idsPor('gastos', 'por_pagar_id', porPagar);
  const aparte = await borrarLoQueQuedoAparte([...gastos, ...pagos]);
  await secreto.from('renglones_de_compra').delete().in('compra_id', compras);
  await secreto.from('compras').update({ gasto_id: null, por_pagar_id: null }).in('id', compras);
  await secreto.from('gastos').delete().in('por_pagar_id', porPagar);
  await secreto.from('gastos').delete().in('id', gastos);
  await secreto.from('gastos_por_pagar').delete().in('id', porPagar);
  await secreto.from('compras').delete().in('id', compras);
  const todos = [...compras, ...renglones, ...gastos, ...porPagar, ...pagos, ...aparte];
  await secreto.from('auditoria').delete().in('registro_id', todos);
}
