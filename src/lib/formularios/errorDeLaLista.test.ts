import { describe, expect, it } from 'vitest';
import { errorDeLaLista } from './errorDeLaLista';

// Revisión general (pedido 242): «Guardar receta» sin insumos no decía nada.
describe('errorDeLaLista', () => {
  it('lee el error de la lista entera, esté donde lo deje el formulario', () => {
    expect(errorDeLaLista({ message: 'Agregá al menos un insumo.' })).toBe(
      'Agregá al menos un insumo.',
    );
    expect(errorDeLaLista({ root: { message: 'Agregá al menos un insumo.' } })).toBe(
      'Agregá al menos un insumo.',
    );
  });

  it('sin error, o con el error de un renglón, nada', () => {
    expect(errorDeLaLista(undefined)).toBeNull();
    expect(errorDeLaLista([{ message: 'otro' }])).toBeNull();
  });
});
