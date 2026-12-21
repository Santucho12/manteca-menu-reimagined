import { afterAll, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import { idDeCuentaDePrueba } from '../consultas-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarFilas } from '../limpieza';
import { descartarVentaSinMandar } from '../../src/lib/vender/escritura';

// Una venta cobrada sin conexión que no se va a guardar deja rastro en Auditoría (pedido 239).
const claves: string[] = [];
const venta = (motivo = 'La cobré de nuevo') => {
  const clave = crypto.randomUUID();
  claves.push(clave);
  return {
    clave,
    totalCentavos: 500_000,
    detalle: '1 × Café (Mediano)',
    cobradaEn: '2026-12-21T15:00:00.000Z',
    cobradaPor: 'Ana',
    motivo,
  };
};
const rastroDe = async (clave: string) =>
  (await clienteSecretoDePruebas().from('auditoria').select('*').eq('registro_id', clave)).data;

afterAll(() => borrarFilas('auditoria', 'registro_id', claves));

describe('descartar una venta sin mandar', () => {
  it.each(['caja', 'encargado', 'admin'] as const)(
    '%s la descarta y queda anotada',
    async (rol) => {
      const datos = venta();
      expect((await descartarVentaSinMandar(await clienteComo(rol), datos)).ok).toBe(true);
      expect(await rastroDe(datos.clave)).toMatchObject([
        {
          tabla: 'ventas_sin_mandar',
          accion: 'anulacion',
          motivo: 'La cobré de nuevo',
          usuario_id: await idDeCuentaDePrueba(rol),
          despues: {
            total_centavos: 500_000,
            descripcion: '1 × Café (Mediano)',
            cobrada_por: 'Ana',
          },
        },
      ]);
    },
  );

  it('el invitado no puede', async () => {
    const datos = venta();
    expect((await descartarVentaSinMandar(await clienteComo('invitado'), datos)).ok).toBe(false);
    expect(await rastroDe(datos.clave)).toEqual([]);
  });

  it('sin motivo no se descarta', async () => {
    const datos = venta(' a ');
    expect(await descartarVentaSinMandar(await clienteComo('caja'), datos)).toEqual({
      ok: false,
      mensaje: 'Escribí por qué la descartás.',
    });
    expect(await rastroDe(datos.clave)).toEqual([]);
  });
});
