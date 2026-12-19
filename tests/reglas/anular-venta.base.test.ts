import { afterAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { crearClienteSinSesion } from '../../src/lib/supabase/sin-sesion';
import { turnoConCierre } from '../../src/lib/ventas/consultas';
import { anularVenta, MENSAJES_DE_VENTAS } from '../../src/lib/ventas/escritura';
import { borrarCierres, diaSiguiente, sembrarCierre } from '../cierres-de-prueba';
import { clienteSecretoDePruebas } from '../clientes';
import { idDeCuentaDePrueba, registrosDe } from '../consultas-de-prueba';
import type { RolDePrueba } from '../cuentas';
import { idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';
import { borrarVentas, sembrarVenta, ventaDe } from '../ventas-de-prueba';

// Anular una venta pasa por una sola función (pedido 231). La caja: las del mostrador de hoy, antes
// del cierre de su turno. El encargado y el admin: cualquiera de su local.
const HOY = diaEnArgentina(new Date());
const MOTIVO = 'Cobrada dos veces';
const ventas: string[] = [];

afterAll(() => borrarVentas(ventas));

async function sembrar(semilla: Parameters<typeof sembrarVenta>[0]) {
  const { id } = await sembrarVenta(semilla);
  ventas.push(id);
  return id;
}

/** Anula y devuelve el código del rechazo, o null si la anuló. */
async function anular(rol: RolDePrueba, id: string, motivo = MOTIVO) {
  const cliente = await clienteComo(rol);
  const { error } = await cliente.rpc('ventas_anular', { la_venta: id, el_motivo: motivo });
  return error?.code ?? null;
}

// Hoy es un día real de la base de pruebas: se prueba en un turno que todavía no tenga cierre.
async function turnoSinCierre(): Promise<1 | 2 | undefined> {
  const secreto = clienteSecretoDePruebas();
  const { data, error } = await secreto
    .from('cierres_de_caja')
    .select('turno')
    .eq('local_id', await idDelLocalPrincipal(secreto))
    .eq('fecha', HOY)
    .eq('anulado', false);
  if (error) throw new Error(`No pude leer los cierres de hoy: ${error.message}`);
  return ([1, 2] as const).find((turno) => !data.some((cierre) => cierre.turno === turno));
}

describe('la caja anula una venta', () => {
  it('del mostrador, de hoy, y queda quién, cuándo y por qué', async (ctx) => {
    const turno = await turnoSinCierre();
    if (!turno) return ctx.skip();
    const id = await sembrar({ origen: 'mostrador', fecha: HOY, turno });
    expect(await anular('caja', id)).toBeNull();
    const caja = await idDeCuentaDePrueba('caja');
    const venta = await ventaDe(id);
    expect(venta).toMatchObject({ anulado: true, motivo_anulacion: MOTIVO, anulado_por: caja });
    expect(venta.fecha_anulacion).not.toBeNull();
    expect(await registrosDe(id)).toContainEqual(
      expect.objectContaining({
        accion: 'anulacion',
        usuario_id: caja,
        despues: expect.objectContaining({ motivo_anulacion: MOTIVO }),
      }),
    );
  });

  it('pero no una de ayer ni una cargada a mano', async () => {
    const deAyer = await sembrar({ origen: 'mostrador', fecha: diaSiguiente(HOY, -1), turno: 2 });
    const aMano = await sembrar({ origen: 'manual', fecha: HOY, turno: 2 });
    for (const id of [deAyer, aMano]) {
      expect(await anular('caja', id)).toBe('PV324');
      expect((await ventaDe(id)).anulado).toBe(false);
    }
    const rechazo = await anularVenta(await clienteComo('caja'), deAyer, MOTIVO);
    expect(rechazo).toEqual({ ok: false, mensaje: MENSAJES_DE_VENTAS.soloDeHoy });
  });

  it('ni una con el cierre de su turno cargado; el encargado y el admin, sí', async (ctx) => {
    const turno = await turnoSinCierre();
    if (!turno) return ctx.skip();
    const una = await sembrar({ origen: 'mostrador', fecha: HOY, turno });
    const otra = await sembrar({ origen: 'mostrador', fecha: HOY, turno });
    const cierre = await sembrarCierre({ fecha: HOY, turno });
    try {
      const caja = await clienteComo('caja');
      expect(await turnoConCierre(caja, HOY, turno)).toBe(true);
      expect(await anular('caja', una)).toBe('PV325');
      expect(await anularVenta(caja, una, MOTIVO)).toEqual({
        ok: false,
        mensaje: MENSAJES_DE_VENTAS.conCierre,
      });
      expect((await ventaDe(una)).anulado).toBe(false);
      expect(await anular('encargado', una)).toBeNull();
      expect(await anular('admin', otra)).toBeNull();
    } finally {
      await borrarCierres([cierre.id]);
    }
    expect(await turnoConCierre(await clienteComo('caja'), HOY, turno)).toBe(false);
  });
});

describe('anular, para cualquiera', () => {
  it('pide el motivo, y una anulada no se anula de nuevo', async () => {
    const id = await sembrar({ fecha: '2026-10-05' });
    expect(await anular('admin', id, '')).toBe('PV306');
    expect(await anular('encargado', id, '   ')).toBe('PV306');
    expect(await anular('encargado', id)).toBeNull();
    expect(await anular('admin', id)).toBe('PV305');
  });

  it('una venta de Fudo no se anula desde el sistema', async () => {
    const id = await sembrar({ origen: 'fudo' });
    expect(await anular('admin', id)).toBe('PV307');
  });

  it('una de otro local no está', async () => {
    const id = await sembrar({ otroLocal: true });
    for (const rol of ['caja', 'encargado', 'admin'] as const) {
      expect(await anular(rol, id), rol).toBe('PV316');
    }
  });

  it('el invitado, el desactivado y quien no entró son rechazados', async () => {
    const id = await sembrar({ fecha: '2026-10-05' });
    expect(await anular('invitado', id)).toBe('42501');
    expect(await anular('desactivado', id)).toBe('42501');
    const visitante = crearClienteSinSesion();
    const { error } = await visitante.rpc('ventas_anular', { la_venta: id, el_motivo: MOTIVO });
    expect(error?.code).toBe('42501');
    expect((await ventaDe(id)).anulado).toBe(false);
  });
});
