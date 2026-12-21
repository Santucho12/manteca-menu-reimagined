import { redirect } from 'next/navigation';
import { describe, expect, it } from 'vitest';
import { exito, fallo } from '../resultado';
import { conRespuesta } from './conRespuesta';
import { SIN_INTERNET, SIN_RESPUESTA } from './mensajesDeConexion';

// Nadie escucha en el puerto 1: el pedido falla de verdad, como con la conexión cortada.
const sinNadieDelOtroLado = () => fetch('http://127.0.0.1:1').then(() => exito(undefined));

// Santiago, 2026-12-20 (pedido 238): guardar sin internet no decía nada.
describe('conRespuesta', () => {
  it('devuelve lo que contestó el servidor, haya salido bien o mal', async () => {
    expect(await conRespuesta(async () => exito(7), true)).toEqual({ ok: true, datos: 7 });
    expect(await conRespuesta(async () => fallo('Elegí otra.'), true)).toEqual({
      ok: false,
      mensaje: 'Elegí otra.',
    });
  });

  it('sin internet dice que no se guardó', async () => {
    expect(await conRespuesta(sinNadieDelOtroLado, false)).toEqual(fallo(SIN_INTERNET));
  });

  it('si se corta en el medio, avisa que puede haber quedado hecho', async () => {
    expect(await conRespuesta(sinNadieDelOtroLado, true)).toEqual(fallo(SIN_RESPUESTA));
  });

  it('lo que se resuelve solo sin internet, como Vender, sigue igual', async () => {
    expect(await conRespuesta(async () => exito('en el equipo'), false)).toEqual(
      exito('en el equipo'),
    );
  });

  it('deja pasar la redirección de Next, que no es un error', async () => {
    const entrar = async () => redirect('/admin');
    await expect(conRespuesta(entrar, true)).rejects.toThrow('NEXT_REDIRECT');
  });
});
