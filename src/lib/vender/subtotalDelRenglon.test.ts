import { describe, expect, it } from 'vitest';
import { subtotalDelRenglon } from './ticket';

const renglon = {
  productoId: 'p',
  presentacionId: 'u',
  nombre: 'Medialuna',
  presentacion: 'Unidad',
  precioCentavos: 300000,
  categoriaId: 'f',
  unidades: 1,
  compartido: true,
  cantidad: 2,
};
const cuenta = {
  renglones: [{ clave: 'p|u', subtotalCentavos: 600000 }],
  totalCentavos: 600000,
  variadas: [] as { categoriaId: string }[],
};

// La cuenta de Vender rehecha de cero (Santiago, 2026-11-21).
describe('subtotalDelRenglon', () => {
  it('lo que sale el renglón según la cuenta', () => {
    expect(subtotalDelRenglon(renglon, cuenta)).toBe(600000);
  });

  it('si entra en la docena variada de su categoría, va por cantidad (null)', () => {
    const conVariada = { ...cuenta, variadas: [{ categoriaId: 'f' }] };
    expect(subtotalDelRenglon(renglon, conVariada)).toBeNull();
    expect(subtotalDelRenglon({ ...renglon, precioEspecial: 250000 }, conVariada)).toBe(600000);
    expect(subtotalDelRenglon({ ...renglon, gramos: 250 }, conVariada)).toBe(600000);
  });
});
