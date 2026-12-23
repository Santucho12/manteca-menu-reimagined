import { afterAll, describe, expect, it, type TestContext } from 'vitest';
import { borrarAnotados } from '../cierres-de-prueba';
import { clienteSecretoDePruebas } from '../clientes';
import { idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';

// Pedido 248: lo anotado en la caja sin internet se manda después, y queda en el turno en el que se
// anotó, no en el de la hora en que volvió la conexión.
const movimientos: string[] = [];
afterAll(() => borrarAnotados(movimientos, []));

const HORA = 3_600_000;
const retiro = (anotadoEn: Date) => ({
  tipo: 'retiro',
  monto_centavos: 1000,
  detalle: 'Prueba sin conexión',
  anotado_en: anotadoEn.toISOString(),
});

/** El turno en el que esa hora anota, como lo dice la base; se saltea si ya tiene cierre. */
async function turnoDe(momento: Date, ctx: TestContext) {
  const caja = await clienteComo('caja');
  const { data } = await caja.rpc('caja_estado_del_turno', { momento: momento.toISOString() });
  const e = data![0]!;
  const fecha = e.postergado_hasta ? e.fecha_trabada : e.fecha;
  const turno = e.postergado_hasta ? e.turno_trabado : e.turno;
  const secreto = clienteSecretoDePruebas();
  const { count } = await secreto
    .from('cierres_de_caja')
    .select('id', { count: 'exact', head: true })
    .eq('local_id', await idDelLocalPrincipal(secreto))
    .eq('fecha', fecha!)
    .eq('turno', turno!)
    .eq('anulado', false);
  if (e.motivo === 'cerrada' || count) ctx.skip();
  return { caja, fecha, turno };
}

async function anotar(momento: Date, ctx: TestContext) {
  const { caja, fecha, turno } = await turnoDe(momento, ctx);
  const { data, error } = await caja.rpc('caja_anotar_movimiento', { datos: retiro(momento) });
  expect(error).toBeNull();
  movimientos.push(data!);
  const fila = await clienteSecretoDePruebas()
    .from('movimientos_de_caja')
    .select('fecha, turno')
    .eq('id', data!)
    .single();
  return { fila: fila.data, fecha, turno };
}

describe('lo anotado en la caja sin internet', () => {
  it('queda en el turno de la hora en que se anotó', async (ctx) => {
    const { fila, fecha, turno } = await anotar(new Date(Date.now() - 20 * HORA), ctx);
    expect(fila).toEqual({ fecha, turno });
  });

  it('una hora que todavía no llegó cuenta como ahora', async (ctx) => {
    const { fila } = await anotar(new Date(Date.now() + HORA), ctx);
    const { fecha, turno } = await turnoDe(new Date(), ctx);
    expect(fila).toEqual({ fecha, turno });
  });

  it('lo anotado hace más de un día no entra: va en el cierre de ese turno', async () => {
    const caja = await clienteComo('caja');
    const { error } = await caja.rpc('caja_anotar_movimiento', {
      datos: retiro(new Date(Date.now() - 30 * HORA)),
    });
    expect(error?.code).toBe('PC321');
  });
});
