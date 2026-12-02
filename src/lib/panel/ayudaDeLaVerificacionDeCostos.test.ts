import { expect, it } from 'vitest';
import { AYUDAS } from './ayudas';

// Lo que arregló el pedido 147 (verificación de Costos, hallazgos 30 a 33) se cuenta en las
// ayudas de las pantallas donde se ve.
const texto = (clave: 'costos' | 'materia-prima') =>
  AYUDAS[clave]!.temas.flatMap((t) => t.puntos).join(' ');

it('Materia prima dice que el contenido de una forma con compras no se cambia', () => {
  expect(texto('materia-prima')).toContain('agregá una forma nueva');
});

it('Costos dice que la receta recuerda si rinde en gramos o en unidades', () => {
  expect(texto('costos')).toContain('recuerda si rinde en gramos o en unidades');
});

it('Costos dice que editar una venta conserva su costo', () => {
  expect(texto('costos')).toContain('Editar una venta conserva el costo');
});
