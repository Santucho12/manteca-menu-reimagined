import { describe, expect, it } from 'vitest';
import { quienCobro } from './quienCobro';

// Pedido 243: si a quien vendió se le sacaba el rol, sus ventas decían «Cobró el sistema».
describe('quienCobro', () => {
  it('dice el nombre de la persona', () => expect(quienCobro('Ana', 'u1')).toBe('Ana'));
  it('si la cuenta ya no tiene rol, lo dice', () =>
    expect(quienCobro(undefined, 'u1')).toBe('una cuenta que ya no tiene rol'));
  it('sin persona no hay nombre: la cargó el sistema', () =>
    expect(quienCobro(undefined, null)).toBeNull());
});
