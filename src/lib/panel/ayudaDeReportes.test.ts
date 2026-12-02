import { describe, expect, it } from 'vitest';
import { AYUDAS } from './ayudas';

const ayuda = AYUDAS.reportes;
const texto = [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(
  ' ',
);

// Lo que la revisión de Reportes (pedido 148) encontró en pantalla y la ayuda no contaba.
describe('la ayuda de Reportes', () => {
  it('no ofrece ordenar la tabla (pedido 156) y el cambio de período no pierde la vista', () => {
    expect(texto).not.toContain('Ordená');
    expect(texto).toContain('Al cambiar el período se conserva la vista de la tabla de Productos');
  });

  it('explica la columna Deja y lo que no tiene costo', () => {
    expect(texto).toContain('Deja es qué parte de lo cobrado queda de ganancia');
    expect(texto).toContain('Sin costo');
  });

  it('dice qué es Sin medio en Cobros', () => {
    expect(texto).toContain('Sin medio');
  });

  it('dice que un cierre se abre y que lo que no se cobró, sin nada, lo dice', () => {
    expect(texto).toContain('Tocá un cierre de Cierres por día para ver su detalle');
  });

  it('cuenta las ventas sin hora y cuándo aparece Mes a mes', () => {
    expect(texto).toContain('sin hora');
    expect(texto).toContain('Mes a mes muestra siempre los últimos seis meses');
  });

  it('cuenta que la tabla principal va de a 50', () => {
    expect(texto).toContain('de a 50');
  });

  it('cuenta las cifras de Caja y equipo, los días que no abrió y el tope del gráfico', () => {
    expect(texto).toContain('cuántos cierres tuvieron diferencia');
    expect(texto).toContain('No abrió');
    expect(texto).toContain('los 31 más grandes');
  });

  it('cuenta el gráfico de los diez, Sin vincular y que las surtidas llevan el nombre de su categoría', () => {
    expect(texto).toContain('Los diez que más vendieron');
    expect(texto).toContain('Sin vincular');
    expect(texto).toContain('con el nombre de su categoría');
  });

  it('cuenta lo de Gastos: cuántos se cargaron y lo sin proveedor al final', () => {
    expect(texto).toContain('cuántos gastos se cargaron');
    expect(texto).toContain('Sin proveedor, en gris y al final');
  });

  it('dice cuándo Balance no se calcula, y ya no habla de fijos ni de cubrirlos (pedido 193)', () => {
    expect(texto).toContain('el balance no se calcula');
    expect(texto).not.toContain('vender más no alcanza');
    expect(texto).not.toContain('cubrir los fijos');
  });

  it('cuenta lo que sumó el pedido 149: el cartel con las ventas, el ticket por turno y Por día', () => {
    expect(texto).toContain('el cartel dice el monto y cuántas ventas hubo');
    expect(texto).toContain('su ticket promedio');
    expect(texto).toContain('Mejor día');
    expect(texto).toContain('el ticket en verde quedó arriba del ticket del período');
  });

  it('habla de lo que representa cada parte, no de «la parte del total»', () => {
    expect(texto).toContain('lo que representa del total');
    expect(texto).not.toContain('la parte del total');
  });

  it('cuenta que Cobros va en torta y que cada fila lleva el color de su tajada (pedido 150)', () => {
    expect(texto).toContain('cada uno en una torta');
    expect(texto).toContain('cada fila lleva el color de su tajada');
  });

  it('cuenta la hora pico y el color de cada turno (pedido 151)', () => {
    expect(texto).toContain('Hora pico');
    expect(texto).toContain('el Mediodía en amarillo y la Noche en violeta');
  });

  it('aclara que la ganancia de Productos no resta los gastos (pedido 155)', () => {
    expect(texto).toContain('La ganancia de Productos no resta los gastos: eso está en Balance.');
  });

  it('dice que la vista de Productos se elige entre las cifras y el gráfico (pedido 157)', () => {
    expect(texto).toContain('Entre las cifras y el gráfico, elegí Por producto o Por categoría');
  });

  it('cuenta Gastos con la torta por categoría y sin tabla por día (pedido 158)', () => {
    expect(texto).toContain('por categoría en una torta y por proveedor en barras');
    expect(texto).toContain('cada día está en el gráfico');
  });

  it('cuenta Caja y equipo en su orden: Por turno y Por persona antes de Cierres por día (pedido 159)', () => {
    const turno = texto.indexOf('Por turno y Por persona');
    expect(turno).toBeGreaterThan(0);
    expect(turno).toBeLessThan(texto.indexOf('Cierres por día lista'));
  });

  it('cuenta los colores de Caja y equipo (pedido 160)', () => {
    expect(texto).toContain('en rojo lo que faltó y en naranja lo que sobró');
  });

  it('no habla de Lo que se dejó de cobrar, que se sacó (pedido 160)', () => {
    expect(texto).not.toContain('Lo que se dejó de cobrar');
  });

  it('cuenta lo que contesta Balance, como lo ve el dueño (pedido 163)', () => {
    for (const parte of [
      'De cada $100 que vendiste',
      'En qué se fue cada $100',
      'Retiraste de la caja',
      'no es un gasto',
      'Todavía debés',
      'Faltó en la caja',
      'los últimos seis meses',
      'Día por día',
      'Para que los números sean reales',
    ]) {
      expect(texto).toContain(parte);
    }
  });
});
