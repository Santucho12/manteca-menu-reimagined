import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { cierreConFondoAnterior, cierrePorId, cierresDelLocal } from '../../src/lib/caja/consultas';
import { borrarCierres, diaLibre, diaSiguiente, sembrarCierre } from '../cierres-de-prueba';
import { clienteComo } from '../sesiones';

const cierres: string[] = [];

afterAll(() => borrarCierres(cierres), 30_000);

async function sembrar(...semillas: Parameters<typeof sembrarCierre>[0][]) {
  const sembrados = await Promise.all(semillas.map((semilla) => sembrarCierre(semilla)));
  cierres.push(...sembrados.map((cierre) => cierre.id));
  return sembrados;
}

describe('cierreConFondoAnterior', () => {
  it('trae el cierre con lo que quedó en el anterior', async () => {
    const dia = diaLibre();
    const [, despues] = await sembrar(
      { fecha: dia, quedaEnCajaCentavos: 300000 },
      { fecha: diaSiguiente(dia) },
    );
    const admin = await clienteComo('admin');
    const resultado = await cierreConFondoAnterior(admin, despues!.id);
    expect(resultado?.fondoAnteriorCentavos).toBe(300000);
    expect(resultado?.cierre).toEqual(await cierrePorId(admin, despues!.id));
  });

  it('un id que no existe da null', async () => {
    const admin = await clienteComo('admin');
    expect(await cierreConFondoAnterior(admin, randomUUID())).toBeNull();
    expect(await cierreConFondoAnterior(admin, 'no-es-un-id')).toBeNull();
  });

  it('Caja ve el cierre de otra persona de su local, no el de otro local', async () => {
    const [delAdmin, ajeno] = await sembrar(
      { cargadoPor: 'admin' },
      { cargadoPor: 'adminOtroLocal', otroLocal: true },
    );
    const caja = await clienteComo('caja');
    const visto = await cierreConFondoAnterior(caja, delAdmin!.id);
    expect(visto?.cierre).toEqual(await cierrePorId(await clienteComo('admin'), delAdmin!.id));
    expect(await cierreConFondoAnterior(caja, ajeno!.id)).toBeNull();
  });
});

// La caja ve los cierres de todo el local, no solo los suyos (pedido 231).
describe('cierresDelLocal', () => {
  it('trae los de todos, los últimos primero, sin los anulados ni los de otro local', async () => {
    const dia = diaLibre();
    const [delAdmin, deCaja, anulado, ajeno] = await sembrar(
      { cargadoPor: 'admin', fecha: dia },
      { cargadoPor: 'caja', fecha: diaSiguiente(dia) },
      { cargadoPor: 'caja', fecha: diaSiguiente(dia, 2), anulado: true },
      { cargadoPor: 'adminOtroLocal', otroLocal: true, fecha: dia },
    );
    const caja = await clienteComo('caja');
    const vistos = (await cierresDelLocal(caja, diaSiguiente(dia, 3))).map((c) => c.id);
    expect(vistos.slice(0, 2)).toEqual([deCaja!.id, delAdmin!.id]);
    expect(vistos).not.toContain(anulado!.id);
    expect(vistos).not.toContain(ajeno!.id);
  });
});
