// Cuánto saldo a favor se puede usar en cada cosa por pagar (pedido 233): lo ve quien le paga a los
// proveedores de su local, y nadie más.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { cargarNotaDeCredito } from '../../src/lib/proveedores/notasDeCredito';
import { crearClienteSinSesion } from '../../src/lib/supabase/sin-sesion';
import { SiembraDeCompras } from '../compras-de-prueba';
import { sembrarPorPagar } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCompras();
const HOY = diaEnArgentina(new Date());
let porPagarId = '';

beforeAll(async () => {
  const { id: proveedorId } = await siembra.proveedor();
  const nota = { proveedorId, fecha: HOY, monto: '3.000', comprobante: '' };
  const cargada = await cargarNotaDeCredito(await clienteComo('admin'), nota);
  if (!cargada.ok) throw new Error(cargada.mensaje);
  porPagarId = (await sembrarPorPagar({ proveedorId, categoria: 'Mercadería' })).id;
  siembra.porPagar.push(porPagarId);
});
afterAll(() => siembra.borrar());

describe('saldos_para_pagar', () => {
  it.each(['admin', 'encargado'] as const)('%s ve lo de su local', async (rol) => {
    const { data, error } = await (await clienteComo(rol)).rpc('saldos_para_pagar');
    expect(error).toBeNull();
    expect(data?.find((s) => s.por_pagar_id === porPagarId)).toEqual({
      por_pagar_id: porPagarId,
      usable_centavos: 300_000,
      de_su_nota_centavos: 0,
    });
  });

  it.each(['caja', 'invitado', 'desactivado', 'adminOtroLocal'] as const)(
    '%s no ve nada de ese por pagar',
    async (rol) => {
      const cliente = await clienteComo(rol);
      const { data, error } = await cliente.rpc('saldos_para_pagar', { el_por_pagar: porPagarId });
      expect(error).toBeNull();
      expect(data).toEqual([]);
    },
  );

  it('sin sesión no se puede pedir', async () => {
    const { error } = await crearClienteSinSesion().rpc('saldos_para_pagar');
    expect(error?.code).toBe('42501');
  });
});
