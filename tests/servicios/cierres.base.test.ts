import { afterAll, describe, expect, it } from 'vitest';
import {
  cierrePorId,
  diasConCierre,
  fechaDelFondoSugerido,
  fondoSugerido,
  listarCierres,
  personasDeCaja,
  toleranciaDeCaja,
} from '../../src/lib/caja/consultas';
import {
  anularCierre,
  cambiarTolerancia,
  editarCierre,
  guardarCierre,
  MENSAJES_DE_CAJA,
} from '../../src/lib/caja/escritura';
import type { DatosDeCierre } from '../../src/lib/caja/esquemas';
import type { FiltrosDeControl } from '../../src/lib/caja/pantalla';
import { diaEnArgentina } from '../../src/lib/fechas';
import { gastoPorId, sinClasificar } from '../../src/lib/gastos/consultas';
import { editarGasto, MENSAJES_DE_GASTOS } from '../../src/lib/gastos/escritura';
import { datosDeGastoParaEditar } from '../../src/lib/gastos/esquemas';
import { sumarMeses } from '../../src/lib/gastos/vencimientos';
import { borrarCierres, diaLibre, gastosDelCierre, sembrarCierre } from '../cierres-de-prueba';
import { idDeCuentaDePrueba } from '../consultas-de-prueba';
import { clienteComo } from '../sesiones';

const cierres: string[] = [];
afterAll(async () => {
  await borrarCierres(cierres);
  await cambiarTolerancia(await clienteComo('admin'), 50000);
});

const datos = (fecha: string, cambios: Partial<DatosDeCierre> = {}): DatosDeCierre => ({
  fecha,
  turno: '2',
  fondoInicial: '10.000',
  efectivo: '25.000,50',
  credito: '3.000',
  debito: '',
  qr: '',
  transferencia: '1.500',
  quedaEnCaja: '8.000',
  comentario: 'Todo normal',
  retiros: [{ monto: '5.000', quien: 'Dueño', movimientoId: '' }],
  ingresos: [],
  // Sin categoría elegida, el gasto del cierre queda Sin clasificar, como siempre.
  gastos: [{ monto: '1.200', descripcion: 'Hielo', categoriaId: '', gastoId: '' }],
  vistos: [],
  controles: [],
  ...cambios,
});

async function guardarComo(rol: 'caja' | 'admin', fecha: string) {
  const resultado = await guardarCierre(await clienteComo(rol), datos(fecha));
  if (!resultado.ok) throw new Error(resultado.mensaje);
  cierres.push(resultado.datos.id);
  return resultado.datos.id;
}

const filtros = (fecha: string, cambios: Partial<FiltrosDeControl> = {}): FiltrosDeControl => ({
  desde: fecha,
  hasta: fecha,
  personaId: null,
  estado: null,
  anulados: false,
  pagina: 1,
  ...cambios,
});

describe('guardar un cierre', () => {
  it('caja lo guarda y lo lee completo, con retiros y gastos', async () => {
    const fecha = diaLibre();
    const id = await guardarComo('caja', fecha);
    const cierre = await cierrePorId(await clienteComo('caja'), id);
    expect(cierre).toMatchObject({
      fecha,
      estado: 'con_diferencia',
      declarados: { efectivo: 2500050 },
      quedaEnCajaCentavos: 800000,
      comentario: 'Todo normal',
      retiros: [{ monto_centavos: 500000, quien: 'Dueño' }],
      gastos: [{ monto_centavos: 120000, descripcion: 'Hielo', anulado: false }],
    });
  });

  it('explica el dia repetido y el dia futuro', async () => {
    const fecha = diaLibre();
    await guardarComo('caja', fecha);
    const caja = await clienteComo('caja');
    expect(await guardarCierre(caja, datos(fecha))).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_CAJA.turnoRepetido,
    });
    const futuro = sumarMeses(diaEnArgentina(new Date()), 1);
    expect(await guardarCierre(caja, datos(futuro))).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_CAJA.diaFuturo,
    });
  });

  it('un invitado no guarda', async () => {
    const resultado = await guardarCierre(await clienteComo('invitado'), datos(diaLibre()));
    expect(resultado).toEqual({ ok: false, mensaje: MENSAJES_DE_CAJA.sinPermiso });
  });

  it('el fondo sugerido es lo que quedo el dia anterior', async () => {
    const { id, fecha } = await sembrarCierre({ quedaEnCajaCentavos: 432100 });
    cierres.push(id);
    const siguiente = new Date(Date.parse(`${fecha}T12:00:00Z`) + 86400000)
      .toISOString()
      .slice(0, 10);
    expect(await fondoSugerido(await clienteComo('caja'), siguiente)).toBe(432100);
  });

  it('dice de que dia viene el fondo sugerido, aunque no sea el de ayer', async () => {
    const { id, fecha } = await sembrarCierre({ quedaEnCajaCentavos: 432100 });
    cierres.push(id);
    const dosDespues = new Date(Date.parse(`${fecha}T12:00:00Z`) + 2 * 86400000)
      .toISOString()
      .slice(0, 10);
    expect(await fechaDelFondoSugerido(await clienteComo('caja'), dosDespues)).toBe(fecha);
  });
});

describe('listas', () => {
  it('caja y el admin ven los del día; se filtran por dia, persona y estado', async () => {
    const fecha = diaLibre();
    const id = await guardarComo('caja', fecha);
    const admin = await clienteComo('admin');
    const delDia = await listarCierres(admin, filtros(fecha));
    expect(await listarCierres(await clienteComo('caja'), filtros(fecha))).toEqual(delDia);
    expect(delDia.filas).toEqual([
      expect.objectContaining({ id, fecha, estado: 'con_diferencia', persona: 'Prueba Caja' }),
    ]);
    expect(delDia.filas[0]!.diferencias.length).toBeGreaterThan(0);
    const deOtro = filtros(fecha, { personaId: await idDeCuentaDePrueba('admin') });
    expect((await listarCierres(admin, deOtro)).filas).toEqual([]);
    expect((await listarCierres(admin, filtros(fecha, { estado: 'cierra' }))).filas).toEqual([]);
    expect(await diasConCierre(admin, fecha, fecha)).toEqual([fecha]);
    const personas = (await personasDeCaja(admin)).map((p) => p.nombre);
    expect(personas).toEqual(expect.arrayContaining(['Prueba Caja', 'Prueba Encargado']));
  });

  it('caja lee el cierre de otra persona igual que el admin', async () => {
    const id = await guardarComo('admin', diaLibre());
    const visto = await cierrePorId(await clienteComo('caja'), id);
    expect(visto).toMatchObject({ id });
    expect(visto).toEqual(await cierrePorId(await clienteComo('admin'), id));
    expect(await cierrePorId(await clienteComo('caja'), 'no-es-un-id')).toBeNull();
  });
});

describe('editar, anular y tolerancia', () => {
  it('el admin edita un cierre y el resultado se recalcula; caja no edita ni el suyo', async () => {
    const fecha = diaLibre();
    const id = await guardarComo('caja', fecha);
    const caja = await clienteComo('caja');
    const nuevos = datos(fecha, { efectivo: '1.000', retiros: [], gastos: [] });
    expect(await editarCierre(caja, id, nuevos)).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_CAJA.sinPermiso,
    });
    expect(await cierrePorId(caja, id)).toMatchObject({ declarados: { efectivo: 2500050 } });
    const admin = await clienteComo('admin');
    expect((await editarCierre(admin, id, nuevos)).ok).toBe(true);
    expect(await cierrePorId(admin, id)).toMatchObject({
      declarados: { efectivo: 100000 },
      retiros: [],
    });
  });

  it('anular anula sus gastos; caja no puede', async () => {
    const id = await guardarComo('caja', diaLibre());
    expect(await anularCierre(await clienteComo('caja'), id, 'x')).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_CAJA.noDisponible,
    });
    const admin = await clienteComo('admin');
    expect((await anularCierre(admin, id, 'Mal contado')).ok).toBe(true);
    expect((await gastosDelCierre(id)).every((g) => g.anulado)).toBe(true);
    expect(await editarCierre(admin, id, datos(diaLibre()))).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_CAJA.anulado,
    });
  });

  it('el admin cambia la tolerancia', async () => {
    const admin = await clienteComo('admin');
    expect((await cambiarTolerancia(admin, 123400)).ok).toBe(true);
    expect(await toleranciaDeCaja(admin)).toBe(123400);
  });
});

describe('el gasto de un cierre, desde Gastos', () => {
  it('avisa que su monto se corrige anulando el cierre', async () => {
    const id = await guardarComo('caja', diaLibre());
    const [fila] = await gastosDelCierre(id);
    const admin = await clienteComo('admin');
    const pendientes = await sinClasificar(admin);
    expect(pendientes.cantidad).toBeGreaterThanOrEqual(1);
    expect(pendientes.categoriaId).toBe(fila!.categoria_id);
    const gasto = await gastoPorId(admin, fila!.id);
    expect(gasto?.cierre_id).toBe(id);
    const cambiado = { ...datosDeGastoParaEditar(gasto!), monto: '1' };
    expect(await editarGasto(admin, gasto!.id, cambiado)).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_GASTOS.deCierre,
    });
  });
});
