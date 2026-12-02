import { afterAll, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import { borrarGastos, sembrarGasto } from '../gastos-de-prueba';

// Pedido 173: el buscador de Pagados compara contra la descripción y el comprobante, sin tildes.
const gastos: string[] = [];
afterAll(async () => {
  await borrarGastos({ gastos });
});

async function gastoConComprobante() {
  const { id } = await sembrarGasto({ descripcion: 'Reparación de la Heladera' });
  gastos.push(id);
  const secreto = clienteSecretoDePruebas();
  await secreto.from('gastos').update({ comprobante: 'A-0001' }).eq('id', id);
  return id;
}

describe('la búsqueda de un gasto', () => {
  it('lleva la descripción y el comprobante, sin tildes y en minúscula', async () => {
    const id = await gastoConComprobante();
    const { data } = await clienteSecretoDePruebas()
      .from('gastos')
      .select('busqueda')
      .eq('id', id)
      .single();
    expect(data?.busqueda).toBe('reparacion de la heladera a-0001');
  });

  it('la auditoría de un cambio no la cuenta como un dato más', async () => {
    const id = await gastoConComprobante();
    const { data } = await clienteSecretoDePruebas()
      .from('auditoria')
      .select('despues')
      .eq('tabla', 'gastos')
      .eq('registro_id', id)
      .eq('accion', 'cambio');
    expect(data?.length).toBeGreaterThan(0);
    for (const fila of data ?? []) expect(fila.despues).not.toHaveProperty('busqueda');
  });
});
