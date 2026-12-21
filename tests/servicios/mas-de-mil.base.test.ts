// Santiago, 2026-12-20 (pedido 238): Supabase devuelve como mucho 1000 filas por respuesta y corta
// el resto sin avisar. Con más, el total de una búsqueda y el último precio salían mal.
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { ultimosPrecios } from '../../src/lib/compras/formas';
import { listarGastos } from '../../src/lib/gastos/consultas';
import { claveDePrecio } from '../../src/lib/materia-prima/precios';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras } from '../compras-de-prueba';
import { borrarGastos, idDeCategoria } from '../gastos-de-prueba';
import { idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';

const MAS_DE_MIL = 1001;
const siembra = new SiembraDeCompras();
const gastos: string[] = [];
afterAll(async () => {
  await borrarGastos({ gastos });
  await siembra.borrar();
});

async function sembrarGastosIguales(descripcion: string) {
  const secreto = clienteSecretoDePruebas();
  const fila = {
    local_id: await idDelLocalPrincipal(secreto),
    fecha: '2015-03-10',
    categoria_id: await idDeCategoria('Otros'),
    monto_centavos: 100,
    descripcion,
    medio_de_pago: 'transferencia' as const,
  };
  const { data, error } = await secreto
    .from('gastos')
    .insert(Array.from({ length: MAS_DE_MIL }, () => fila))
    .select('id');
  if (error) throw new Error(`No pude sembrar los gastos: ${error.message}`);
  gastos.push(...data.map((g) => g.id));
}

async function compraRecibida(proveedorId: string, renglones: { forma: string; precio: number }[]) {
  const secreto = clienteSecretoDePruebas();
  const local_id = await idDelLocalPrincipal(secreto);
  const compra = { local_id, proveedor_id: proveedorId, estado: 'recibida' as const };
  const { data, error } = await secreto
    .from('compras')
    .insert({ ...compra, fecha: '2015-03-10' })
    .select('id')
    .single();
  if (error) throw new Error(`No pude sembrar la compra: ${error.message}`);
  const filas = renglones.map(({ forma, precio }) => ({
    local_id,
    compra_id: data.id,
    forma_de_compra_id: forma,
    cantidad: 1,
    precio_unitario_centavos: precio,
    subtotal_centavos: precio,
  }));
  const puestos = await secreto.from('renglones_de_compra').insert(filas);
  if (puestos.error) throw new Error(`No pude sembrar los renglones: ${puestos.error.message}`);
}

describe('más de 1000 registros', () => {
  it('el total de una búsqueda en Gastos los suma todos', async () => {
    const descripcion = `Corte de mil ${randomUUID().slice(0, 8)}`;
    await sembrarGastosIguales(descripcion);
    const lista = await listarGastos(await clienteComo('admin'), {
      desde: '2015-03-01',
      hasta: '2015-03-31',
      pagina: 1,
      busqueda: descripcion,
    });
    expect(lista.total).toBe(MAS_DE_MIL);
    expect(lista.totalCentavos).toBe(MAS_DE_MIL * 100);
  });

  it('el último precio de una forma aparece aunque después se hayan cargado más de mil renglones', async () => {
    const proveedor = await siembra.proveedor();
    const vieja = await siembra.forma(proveedor.id);
    const otra = await siembra.forma(proveedor.id);
    await compraRecibida(proveedor.id, [{ forma: vieja.id, precio: 4_500 }]);
    const muchos = Array.from({ length: MAS_DE_MIL }, () => ({ forma: otra.id, precio: 700 }));
    await compraRecibida(proveedor.id, muchos);
    const precios = await ultimosPrecios(await clienteComo('admin'));
    expect(precios.get(claveDePrecio(vieja.id, proveedor.id))?.precioCentavos).toBe(4_500);
  });
});
