import { describe, expect, it } from 'vitest';
import { MENSAJES } from '../usuarios/errores';
import {
  detalleDelTicket,
  encolar,
  esDeOtraPersona,
  leerCola,
  marcarRechazo,
  paraMandar,
  sacarDeLaCola,
  trasMandar,
  type Almacen,
} from './cola';
import { MENSAJES_DEL_MOSTRADOR } from './escritura';

// Sin conexión, la venta queda en el equipo y se manda sola al volver internet (pedido 102).
function almacenEnMemoria(): Almacen {
  const datos = new Map<string, string>();
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v) };
}

const venta = (clave: string) => ({ clave, renglones: [], pagos: [], totalCentavos: 1000 });

describe('la cola de ventas sin conexión', () => {
  it('guarda, lee y saca por clave, sin repetir', () => {
    const almacen = almacenEnMemoria();
    encolar(almacen, venta('a'));
    encolar(almacen, venta('b'));
    encolar(almacen, venta('a'));
    expect(leerCola(almacen).map((v) => v.clave)).toEqual(['a', 'b']);
    sacarDeLaCola(almacen, 'a');
    expect(leerCola(almacen).map((v) => v.clave)).toEqual(['b']);
  });

  it('si lo guardado está roto, empieza vacía', () => {
    const almacen = almacenEnMemoria();
    almacen.setItem('ventas-sin-mandar', '{roto');
    expect(leerCola(almacen)).toEqual([]);
  });
});

// Punto 2 de la revisión general (pedido 239): una rechazada frenaba a todas las de atrás.
describe('trasMandar', () => {
  const rechazo = (mensaje: string) => trasMandar({ ok: false, mensaje });

  it('la que entró sale de la cola', () => {
    expect(trasMandar({ ok: true, datos: null })).toBe('sacar');
  });

  it('lo que se arregla solo espera: sin respuesta, la traba, la caja cerrada o la sesión', () => {
    expect(trasMandar(null)).toBe('esperar');
    expect(rechazo(MENSAJES_DEL_MOSTRADOR.horaDelCierre)).toBe('esperar');
    expect(rechazo(MENSAJES_DEL_MOSTRADOR.cajaCerrada)).toBe('esperar');
    expect(rechazo(MENSAJES_DEL_MOSTRADOR.generico)).toBe('esperar');
    expect(rechazo(MENSAJES.sesionVencida)).toBe('esperar');
  });

  it('lo que alguien tiene que corregir queda marcado', () => {
    expect(rechazo(MENSAJES_DEL_MOSTRADOR.precio)).toBe('marcar');
    expect(rechazo(MENSAJES_DEL_MOSTRADOR.tipoDeVenta)).toBe('marcar');
  });
});

describe('cuáles se mandan solas', () => {
  const de = (clave: string, id: string) => ({
    ...venta(clave),
    cobradaPor: { id, nombre: 'Ana' },
  });

  it('las de quien está y las viejas sin nombre; no las marcadas ni las de otra persona', () => {
    const almacen = almacenEnMemoria();
    [venta('vieja'), de('mia', 'yo'), de('ajena', 'ana'), de('mal', 'yo')].forEach((v) =>
      encolar(almacen, v),
    );
    marcarRechazo(almacen, 'mal', 'Cambió un precio');
    const cola = leerCola(almacen);
    expect(paraMandar(cola, 'yo').map((v) => v.clave)).toEqual(['vieja', 'mia']);
    expect(cola.map((v) => esDeOtraPersona(v, 'yo'))).toEqual([false, false, true, false]);
    expect(cola[3]!.rechazo).toBe('Cambió un precio');
  });

  it('volver a cobrarla, ya corregida, le saca el rechazo', () => {
    const almacen = almacenEnMemoria();
    encolar(almacen, venta('a'));
    marcarRechazo(almacen, 'a', 'Cambió un precio');
    encolar(almacen, venta('a'));
    expect(leerCola(almacen)[0]!.rechazo).toBeUndefined();
  });
});

describe('detalleDelTicket', () => {
  it('dice qué llevaba, con lo pesado en gramos', () => {
    const r = { productoId: 'p', presentacionId: 'f', precioCentavos: 1, cantidad: 2 };
    expect(
      detalleDelTicket([
        { ...r, nombre: 'Café', presentacion: 'Mediano' },
        { ...r, nombre: 'Masas', presentacion: 'Por cuarto', cantidad: 1, gramos: 300 },
      ]),
    ).toBe('2 × Café (Mediano), 300 g de Masas');
  });
});
