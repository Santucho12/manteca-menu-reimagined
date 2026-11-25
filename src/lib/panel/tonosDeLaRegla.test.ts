import { describe, expect, it } from 'vitest';
import {
  tonoDeAccion,
  tonoDeFrecuencia,
  tonoDeTurno,
  tonoDeRol,
  tonoDeEstadoDeCuenta,
  tonoDelMedio,
  tonoDelTipo,
} from './tonosDeLaRegla';

// La regla de color con los tonos del frente bento (Santiago, 2026-11-21): verde bien, rojo mal,
// gris apagado; violeta, rojo y naranja para distinguir; el Mediodía en amarillo.
describe('los tonos de la regla', () => {
  it('el tipo de venta por su lugar en Tipos de venta; Otro y los que no están, apagados', () => {
    // Cada uno de los primeros cuatro lleva un color distinto (Santiago, 2026-11-21).
    const tipos = ['Local', 'Pedidos Ya', 'Cheaf', 'Otro', 'Mayorista'];
    expect(tipos.map((t) => tonoDelTipo(t, tipos))).toEqual([
      'violeta',
      'mal',
      'naranja',
      'apagado',
      'azul',
    ]);
    expect(tonoDelTipo('Viejo', tipos)).toBe('apagado');
    // Un tipo nuevo al final no repite el color de ninguno de los anteriores.
    const con = [...tipos, 'Nuevo'];
    const colores = con.filter((t) => t !== 'Otro').map((t) => tonoDelTipo(t, con));
    expect(new Set(colores).size).toBe(colores.length);
  });

  it('cada medio con su tono, sin el verde de "está bien"', () => {
    expect(tonoDelMedio('efectivo')).toBe('violeta');
    expect(tonoDelMedio('credito')).toBe('azul');
    expect(tonoDelMedio('debito')).toBe('naranja');
    expect(tonoDelMedio('fuera_de_caja')).toBe('apagado');
    const medios = ['efectivo', 'credito', 'debito', 'qr', 'transferencia'];
    expect(new Set(medios.map(tonoDelMedio)).size).toBe(medios.length);
  });

  it('las acciones de Auditoría y los turnos', () => {
    expect(tonoDeAccion('alta')).toBe('bien');
    expect(tonoDeAccion('anulacion')).toBe('mal');
    expect(tonoDeAccion('desactivacion')).toBe('apagado');
    expect(tonoDeAccion('cambio')).toBe('violeta');
    expect(tonoDeTurno(1)).toBe('amarillo');
    expect(tonoDeTurno(2)).toBe('violeta');
  });
  it('los medios de los gastos siguen la misma regla que los de las ventas', () => {
    expect(tonoDelMedio('efectivo_caja')).toBe('violeta');
    expect(tonoDelMedio('tarjeta')).toBe('azul');
    expect(tonoDelMedio('cheque')).toBe('naranja');
    expect(tonoDelMedio('otro')).toBe('apagado');
  });

  it('cada frecuencia de un gasto fijo, con su tono para distinguirla', () => {
    expect(tonoDeFrecuencia('mensual')).toBe('violeta');
    expect(tonoDeFrecuencia('bimestral')).toBe('naranja');
    expect(tonoDeFrecuencia('anual')).toBe('mal');
  });
  it('cada rol y cada estado de una cuenta, con un color que no repite ningún otro', () => {
    expect(tonoDeRol('admin')).toBe('violeta');
    expect(tonoDeRol('caja')).toBe('turquesa');
    expect(tonoDeRol('invitado')).toBe('amarillo');
    expect(tonoDeRol('encargado')).toBe('azul');
    expect(tonoDeEstadoDeCuenta('Pendiente')).toBe('naranja');
    expect(tonoDeEstadoDeCuenta('Activa')).toBe('bien');
    expect(tonoDeEstadoDeCuenta('Desactivada')).toBe('apagado');
    expect(tonoDeEstadoDeCuenta('Rechazada')).toBe('mal');
    const roles = (['admin', 'caja', 'invitado', 'encargado'] as const).map(tonoDeRol);
    const estados = (['Pendiente', 'Activa', 'Desactivada', 'Rechazada'] as const).map(
      tonoDeEstadoDeCuenta,
    );
    expect(new Set([...roles, ...estados]).size).toBe(8);
  });
});
