import { describe, expect, it } from 'vitest';
import { exito, fallo } from '../resultado';
import { MENSAJES } from '../usuarios/errores';
import {
  EN_COLA,
  descartar,
  encolarAccion,
  esEnCola,
  leerAcciones,
  marcarRechazoDeAccion,
  paraMandarAcciones,
  sacarAccion,
  trasMandarAccion,
  type Almacen,
} from './colaDeAcciones';

// Pedido 248: sin internet, lo que se carga en el panel queda en el equipo y se manda solo después.
function almacenEnMemoria(): Almacen {
  const datos = new Map<string, string>();
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v) };
}

const CAJA = { id: 'u-caja', nombre: 'Caja' };
const GUARDADA = '2026-12-22T15:00:00.000Z';

function gastoEnCola(almacen: Almacen, monto = '1000') {
  return encolarAccion(almacen, {
    nombre: 'cargarGasto',
    datos: { monto },
    por: CAJA,
    guardadaEn: GUARDADA,
  });
}

describe('la cola de lo cargado sin conexión', () => {
  it('guarda en orden, con su id, quién y cuándo, y saca por id', () => {
    const almacen = almacenEnMemoria();
    const primera = gastoEnCola(almacen, '1000');
    const segunda = gastoEnCola(almacen, '2000');
    expect(leerAcciones(almacen).map((a) => a.datos)).toEqual([
      { monto: '1000' },
      { monto: '2000' },
    ]);
    expect(primera.id).not.toBe(segunda.id);
    expect(leerAcciones(almacen)[0]).toMatchObject({ por: CAJA, guardadaEn: GUARDADA });
    sacarAccion(almacen, primera.id);
    expect(leerAcciones(almacen).map((a) => a.id)).toEqual([segunda.id]);
  });

  it('lo que la base no aceptó queda con el motivo, no se vuelve a mandar y se puede descartar', () => {
    const almacen = almacenEnMemoria();
    const { id } = gastoEnCola(almacen);
    marcarRechazoDeAccion(almacen, id, 'La caja de este turno ya cerró.');
    expect(leerAcciones(almacen)[0]?.rechazo).toBe('La caja de este turno ya cerró.');
    expect(paraMandarAcciones(leerAcciones(almacen), CAJA.id)).toEqual([]);
    descartar(almacen, id);
    expect(leerAcciones(almacen)).toEqual([]);
  });

  it('lo de otra persona no se manda con la sesión de quien entró después', () => {
    const almacen = almacenEnMemoria();
    gastoEnCola(almacen);
    expect(paraMandarAcciones(leerAcciones(almacen), CAJA.id)).toHaveLength(1);
    expect(paraMandarAcciones(leerAcciones(almacen), 'u-otro')).toEqual([]);
  });

  it('un almacén roto se lee como vacío', () => {
    const almacen = almacenEnMemoria();
    almacen.setItem('acciones-sin-mandar', '{roto');
    expect(leerAcciones(almacen)).toEqual([]);
  });

  it('qué hacer según lo que contestó la base', () => {
    expect(trasMandarAccion(null)).toBe('esperar');
    expect(trasMandarAccion(exito({ id: 'x' }))).toBe('sacar');
    expect(trasMandarAccion(fallo(MENSAJES.sesionVencida))).toBe('esperar');
    expect(trasMandarAccion(fallo('La caja de este turno ya cerró.'))).toBe('marcar');
  });

  it('la respuesta de algo que quedó en la cola se reconoce', () => {
    expect(esEnCola(EN_COLA)).toBe(true);
    expect(esEnCola({ id: 'x' })).toBe(false);
    expect(esEnCola(undefined)).toBe(false);
  });
});
