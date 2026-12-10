// Santiago, 2026-12-10 (pedido 219): el número de factura al marcar como pago, y en Pagados.
import { afterAll, describe, expect, it } from 'vitest';
import { listarGastos } from '../../src/lib/gastos/consultas';
import type { DatosDePago } from '../../src/lib/gastos/esquemas';
import { pagar, pagosPendientes } from '../../src/lib/gastos/pagos';
import { clienteSecretoDePruebas } from '../clientes';
import { borrarGastos, sembrarPorPagar } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

const porPagar: string[] = [];
afterAll(() => borrarGastos({ porPagar }));

const DIA = '2020-03-05';

async function anotado(comprobante: string | null) {
  const { id } = await sembrarPorPagar({ descripcion: 'Luz' });
  porPagar.push(id);
  if (comprobante) {
    const secreto = clienteSecretoDePruebas();
    const { error } = await secreto.from('gastos_por_pagar').update({ comprobante }).eq('id', id);
    if (error) throw new Error(error.message);
  }
  return id;
}

async function pagado(porPagarId: string, extra: Partial<DatosDePago> = {}) {
  const datos: DatosDePago = {
    porPagarId,
    fecha: DIA,
    monto: '8.000',
    medioDePago: 'transferencia',
    clave: crypto.randomUUID(),
    ...extra,
  };
  const resultado = await pagar(await clienteComo('admin'), datos);
  if (!resultado.ok) throw new Error(resultado.mensaje);
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select('comprobante')
    .eq('id', resultado.datos.id)
    .single();
  return data!.comprobante;
}

describe('el número de factura al pagar', () => {
  it('lo por pagar lo trae para mostrarlo en la ventana', async () => {
    const id = await anotado('A-1');
    const pendientes = await pagosPendientes(await clienteComo('admin'));
    expect(pendientes.find((p) => p.id === id)?.comprobante).toBe('A-1');
  });

  it('queda el que se escribe al pagar, y se ve en Pagados', async () => {
    expect(await pagado(await anotado(null), { comprobante: 'B-22' })).toBe('B-22');
    expect(await pagado(await anotado('A-1'), { comprobante: 'A-2' })).toBe('A-2');
    const lista = await listarGastos(await clienteComo('admin'), {
      desde: DIA,
      hasta: DIA,
      pagina: 1,
    });
    expect(lista.filas.map((f) => f.comprobante)).toEqual(expect.arrayContaining(['B-22', 'A-2']));
  });

  it('borrado en la ventana, queda sin número; sin mandarlo, el que había', async () => {
    expect(await pagado(await anotado('A-1'), { comprobante: '' })).toBeNull();
    expect(await pagado(await anotado('A-1'))).toBe('A-1');
  });
});
