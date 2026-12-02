import { expect, it } from 'vitest';
import { nombreDeCampo } from './textos';

// La receta anota si rinde en gramos o en unidades (pedido 147): Auditoría lo dice en español.
it('la columna rinde_en_gramos se lee como «Rinde en gramos»', () => {
  expect(nombreDeCampo('rinde_en_gramos')).toBe('Rinde en gramos');
});
