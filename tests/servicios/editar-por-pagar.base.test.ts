// Santiago, 2026-11-30 (pedido 185): el servicio que edita lo por pagar.
import { afterAll, describe, expect, it } from 'vitest';
import { editarPorPagar, porPagarParaEditar } from '../../src/lib/gastos/editarPorPagar';
import { clienteSecretoDePruebas } from '../clientes';
import { borrarGastos, sembrarPorPagar, sembrarRecurrente } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

const porPagar: string[] = [];
const recurrentes: string[] = [];
afterAll(() => borrarGastos({ porPagar, recurrentes }));

async function anotado() {
  const { id } = await sembrarPorPagar({ descripcion: 'Flete' });
  porPagar.push(id);
  return id;
}

const delFijo = async (id: string) =>
  (
    await clienteSecretoDePruebas()
      .from('gastos_por_pagar')
      .select('vencimiento, monto_centavos')
      .eq('recurrente_id', id)
  ).data!;

describe('editar lo por pagar', () => {
  it('trae lo anotado listo para el formulario y lo guarda', async () => {
    const admin = await clienteComo('admin');
    const id = await anotado();
    const leido = await porPagarParaEditar(admin, id);
    expect(leido).toMatchObject({ esFijo: false, deCompra: false });
    expect(leido!.inicial).toMatchObject({ descripcion: 'Flete', monto: '8.000' });
    const guardado = await editarPorPagar(admin, { ...leido!.inicial, monto: '9.000' });
    expect(guardado.ok).toBe(true);
    expect((await porPagarParaEditar(admin, id))!.inicial.monto).toBe('9.000');
  });

  it('de un fijo que no venció, carga ese solo pago con el monto nuevo', async () => {
    const admin = await clienteComo('admin');
    const fijo = await sembrarRecurrente({ primerVencimiento: '2099-05-10' });
    recurrentes.push(fijo.id);
    const leido = await porPagarParaEditar(admin, `${fijo.id}_2099-05-10`);
    expect(leido).toMatchObject({ esFijo: true });
    expect(await delFijo(fijo.id)).toEqual([]);
    await editarPorPagar(admin, { ...leido!.inicial, monto: '1.000' });
    expect(await delFijo(fijo.id)).toEqual([{ vencimiento: '2099-05-10', monto_centavos: 100000 }]);
  });

  it('caja no edita', async () => {
    const id = await anotado();
    const leido = await porPagarParaEditar(await clienteComo('admin'), id);
    const caja = await editarPorPagar(await clienteComo('caja'), { ...leido!.inicial, monto: '1' });
    expect(caja.ok).toBe(false);
  });
});
