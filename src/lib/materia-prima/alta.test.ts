import { describe, expect, it } from 'vitest';
import {
  esElSegundoPaso,
  pasosDelAlta,
  rutaDeLaForma,
  rutaDelSegundoPaso,
  rutaParaSumarFormas,
  vueltaDeLasFormas,
} from './alta';

describe('el alta de un insumo en dos pasos', () => {
  it('al cargar el insumo sigue a su forma de compra, marcado como segundo paso', () => {
    expect(rutaDelSegundoPaso('abc')).toBe('/admin/materia-prima/abc/formas/nueva?paso=2');
  });

  it('la forma de compra sabe si viene del alta', () => {
    expect(esElSegundoPaso('2')).toBe(true);
  });

  it('entrando a sumar una forma desde la ficha, no es el segundo paso', () => {
    expect(esElSegundoPaso(undefined)).toBe(false);
    expect(esElSegundoPaso(['2', '2'])).toBe(false);
  });
});

describe('sumar formas desde la ficha o desde Editar', () => {
  it('desde Editar, el enlace lo dice y al guardar vuelve a Editar', () => {
    expect(rutaParaSumarFormas('abc', 'editar')).toBe(
      '/admin/materia-prima/abc/formas/nueva?desde=editar',
    );
    expect(vueltaDeLasFormas('abc', 'editar')).toBe('/admin/materia-prima/abc/editar');
  });

  it('desde la ficha, o con cualquier otra cosa, vuelve a la ficha', () => {
    expect(rutaParaSumarFormas('abc')).toBe('/admin/materia-prima/abc/formas/nueva');
    expect(vueltaDeLasFormas('abc', undefined)).toBe('/admin/materia-prima/abc');
    expect(vueltaDeLasFormas('abc', ['editar', 'editar'])).toBe('/admin/materia-prima/abc');
  });
});

describe('abrir una forma de compra', () => {
  it('desde Editar lleva la marca, para volver ahí', () => {
    expect(rutaDeLaForma('abc', 'f1', 'editar')).toBe(
      '/admin/materia-prima/abc/formas/f1?desde=editar',
    );
    expect(rutaDeLaForma('abc', 'f1')).toBe('/admin/materia-prima/abc/formas/f1');
  });
});

describe('los pasos del alta', () => {
  it('en el paso 1, el primero es el actual y falta el segundo', () => {
    expect(pasosDelAlta(1)).toEqual([
      { numero: 1, titulo: 'Datos del insumo', estado: 'actual' },
      { numero: 2, titulo: 'Cómo se compra', estado: 'falta' },
    ]);
  });

  it('en el paso 2, el primero ya está hecho', () => {
    expect(pasosDelAlta(2).map((p) => p.estado)).toEqual(['hecho', 'actual']);
  });
});
