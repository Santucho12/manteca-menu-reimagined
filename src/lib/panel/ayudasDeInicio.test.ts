import { describe, expect, it } from 'vitest';
import { AYUDAS } from './ayudas';

const textoDe = (clave: 'inicio' | 'materia-prima') =>
  AYUDAS[clave].temas.flatMap((t) => [t.titulo, ...t.puntos]).join(' ');

// Pedido 120: los avisos de Materia prima, con sus numeros, en la ayuda de Inicio.
describe('la ayuda de los avisos de Materia prima', () => {
  it('Inicio cuenta los cinco, con sus numeros y sus grupos', () => {
    for (const parte of [
      'sin precio',
      'subió 20 % o más',
      'desactivados que siguen en recetas',
      '25 % o más',
      'envases del mismo tamaño',
      '60 días',
      '1 semana o más sin recibir',
      'cargado dos veces',
      'le debés',
      'llegaron incompletos',
      '4 veces o más lo habitual',
      'sin cargar lo que vino',
      'no se avisa dos veces',
      'Materia prima y Proveedores',
    ]) {
      expect(textoDe('inicio')).toContain(parte);
    }
  });

  it('dice que suman en el menu de la izquierda, contando cada caso', () => {
    expect(textoDe('inicio')).not.toContain('No suman números');
    expect(textoDe('inicio')).toContain('Costos, Materia prima y Proveedores muestran en el menú');
  });

  it('Materia prima cuenta el filtro Sin precio en recetas', () => {
    expect(textoDe('materia-prima')).toContain('Sin precio en recetas');
  });
});

// Pedido 121: los seis avisos de Menu, con sus numeros y a que seccion suman.
describe('la ayuda de los avisos de Menu', () => {
  it('Inicio cuenta los seis, con sus numeros', () => {
    for (const parte of [
      'no dice cuánto trae',
      'sin receta',
      '5 más vendidos',
      'margen objetivo',
      'sin ningún precio',
      '4 veces',
      'sin productos para mostrar',
      'Menú o en Costos',
    ]) {
      expect(textoDe('inicio')).toContain(parte);
    }
  });
});
