import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  esquemaAsignarRol,
  esquemaCambioObligado,
  esquemaCuenta,
  esquemaIngreso,
  esquemaRegistro,
} from './esquemas';

const ID = '5f0c7e2a-8f8f-4c6e-9b0a-2f6d1c3b4a5e';
const registro = {
  nombre: 'Ana',
  email: 'ana@manteca.test',
  contrasena: 'una-clave-larga',
  repetida: 'una-clave-larga',
};

function mensajes(esquema: z.ZodType, valor: unknown): string[] {
  const resultado = esquema.safeParse(valor);
  return resultado.success ? [] : resultado.error.issues.map((problema) => problema.message);
}

describe('esquemas de usuarios', () => {
  it('el registro limpia el nombre y deja el email en minusculas', () => {
    const datos = esquemaRegistro.parse({
      ...registro,
      nombre: '  Ana  ',
      email: ' Ana@Manteca.TEST ',
    });
    expect(datos).toMatchObject({ nombre: 'Ana', email: 'ana@manteca.test' });
  });

  it('el ingreso tambien deja el email en minusculas', () => {
    expect(esquemaIngreso.parse({ email: 'ANA@manteca.test', contrasena: 'x' }).email).toBe(
      'ana@manteca.test',
    );
  });

  it('rechaza un nombre vacio', () => {
    expect(mensajes(esquemaRegistro, { ...registro, nombre: '   ' })).toEqual([
      'Escribí el nombre.',
    ]);
  });

  it('rechaza un email invalido', () => {
    expect(mensajes(esquemaRegistro, { ...registro, email: 'ana' })).toEqual([
      'Escribí un email válido.',
    ]);
  });

  it('rechaza una contraseña de menos de 6 caracteres', () => {
    expect(
      mensajes(esquemaRegistro, { ...registro, contrasena: 'corta', repetida: 'corta' }),
    ).toEqual(['La contraseña tiene que tener al menos 6 caracteres.']);
  });

  it('rechaza una contraseña de mas de 72 caracteres, que bcrypt cortaria', () => {
    const larga = 'x'.repeat(73);
    expect(mensajes(esquemaRegistro, { ...registro, contrasena: larga, repetida: larga })).toEqual([
      'La contraseña puede tener hasta 72 caracteres.',
    ]);
  });

  it('el registro rechaza una contraseña repetida distinta, en el campo repetida', () => {
    const resultado = esquemaRegistro.safeParse({ ...registro, repetida: 'otra-clave-larga' });
    expect(resultado.error?.issues.map((p) => [p.path, p.message])).toEqual([
      [['repetida'], 'Las contraseñas no coinciden.'],
    ]);
  });

  // El formulario valida y manda el resultado, y el servidor lo valida de nuevo con el mismo
  // esquema: lo que sale tiene que volver a pasar.
  it('lo que el formulario de registro manda, el servidor lo acepta', () => {
    const enviado = esquemaRegistro.parse(registro);
    expect(mensajes(esquemaRegistro, enviado)).toEqual([]);
  });

  it('el cambio obligado rechaza una contraseña repetida distinta', () => {
    const resultado = esquemaCambioObligado.safeParse({
      nueva: 'una-clave',
      repetida: 'otra-clave',
    });
    expect(resultado.error?.issues.map((p) => [p.path, p.message])).toEqual([
      [['repetida'], 'Las contraseñas no coinciden.'],
    ]);
  });

  it('lo que el formulario del cambio obligado manda, el servidor lo acepta', () => {
    const enviado = esquemaCambioObligado.parse({ nueva: 'una-clave', repetida: 'una-clave' });
    expect(mensajes(esquemaCambioObligado, enviado)).toEqual([]);
  });

  it.each(['caja', 'encargado', 'admin', 'invitado'])('asignar rol acepta %s', (rol) => {
    expect(mensajes(esquemaAsignarRol, { id: ID, rol })).toEqual([]);
  });

  it('asignar rol rechaza uno que no existe', () => {
    expect(mensajes(esquemaAsignarRol, { id: ID, rol: 'superadmin' })).toEqual([
      'Elegí Pendiente, Caja, Encargado o Admin.',
    ]);
  });

  it('rechaza un id que no es de una cuenta', () => {
    expect(mensajes(esquemaCuenta, { id: '1' })).toEqual(['La cuenta no es válida.']);
  });
});
