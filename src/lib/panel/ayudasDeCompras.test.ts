import { describe, expect, it } from 'vitest';
import { AYUDAS } from './ayudas';

// Las ayudas de lo que se compra y lo que cuesta: cada una cuenta lo que hace su pantalla
// (pedido 119). Salieron de ayudas.test.ts, que no entraba en 300 lineas.
describe('las ayudas de Proveedores, Costos y Materia prima', () => {
  it.each([
    [
      'proveedores',
      [
        'Buscar por nombre',
        'Pagado este mes',
        'WhatsApp',
        '549',
        'mes y del año',
        'mismo nombre',
        'gastos fijos',
        'Observaciones',
        'Por pagar',
        'Armar pedido',
        'Recibir',
        'mientras escribís',
        'Toda la materia prima',
        'Qué le comprás',
        'Precio de referencia',
        'primera compra',
        'Agregar otra',
        'Ya no se le compra',
        'Lo pagado este año',
        'Con detalle',
        'Lo que le debés',
        'Total estimado',
        'Cambiar',
        'Copiar',
        'Desactivado no se le puede pedir',
        'de a 25',
      ],
    ],
    [
      'costos',
      [
        'Margen objetivo',
        'Margen mínimo',
        'Precio sugerido',
        'receta propia',
        'Cómo se vende',
        'Agregado',
        'Márgenes y agregados',
      ],
    ],
    [
      'materia-prima',
      [
        'En qué se mide',
        'por kilo',
        'Precio de referencia',
        'última compra',
        'mismo nombre',
        'mientras escribís',
        'Todos los proveedores',
        'En recetas',
        'Sin precio',
        'Cargar y seguir',
        'Saltar por ahora',
        'Cuánto trae',
        'casi igual',
        'Qué le comprás',
        'De la compra del',
        'Ningún proveedor',
        'Volver a usar',
        'Últimas compras',
        'su gasto',
        'Recetas que lo usan',
        'Ver todas',
        'Ver desactivados',
      ],
    ],
  ] as const)('la ayuda de %s cuenta lo que hace su pantalla', (clave, partes) => {
    const ayuda = AYUDAS[clave];
    const texto = [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(
      ' ',
    );
    for (const parte of partes) expect(texto).toContain(parte);
  });

  // Pedido 119: lo que decian y ya no es asi desde los pedidos 112 a 117.
  it('Materia prima y Proveedores no piden apretar Buscar, y el precio ya no es de la forma', () => {
    const texto = (clave: 'materia-prima' | 'proveedores') => {
      const ayuda = AYUDAS[clave];
      return [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(' ');
    };
    expect(texto('materia-prima')).not.toContain('apretá Buscar');
    expect(texto('proveedores')).not.toContain('apretá Buscar');
    expect(texto('materia-prima')).not.toContain('la forma que cambiaste por última vez');
    expect(AYUDAS.costos.temas.map((t) => t.titulo)).not.toContain('Ajustes');
  });
});
