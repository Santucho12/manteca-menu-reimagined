import { describe, expect, it } from 'vitest';
import { gruposDeCategorias, notaDeCategorias } from './gruposDeCategorias';

const categoria = (nombre: string, activo = true, de_sistema = false) => ({
  nombre,
  activo,
  de_sistema,
});

describe('gruposDeCategorias', () => {
  it('separa las activas, las desactivadas y las del sistema, sin cambiar su orden', () => {
    const grupos = gruposDeCategorias([
      categoria('Alquiler'),
      categoria('Sin clasificar', true, true),
      categoria('Sueldos'),
      categoria('Limpieza', false),
    ]);
    expect(grupos.activas.map((c) => c.nombre)).toEqual(['Alquiler', 'Sueldos']);
    expect(grupos.desactivadas.map((c) => c.nombre)).toEqual(['Limpieza']);
    expect(grupos.delSistema.map((c) => c.nombre)).toEqual(['Sin clasificar']);
  });
});

describe('notaDeCategorias', () => {
  it('cuenta las activas sin la del sistema', () => {
    const lista = [categoria('Alquiler'), categoria('Otros'), categoria('X', true, true)];
    expect(notaDeCategorias(lista)).toBe('2 activas · nada se borra');
  });

  it('en singular con una sola', () => {
    expect(notaDeCategorias([categoria('Alquiler')])).toBe('1 activa · nada se borra');
  });
});
