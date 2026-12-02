import { describe, expect, it } from 'vitest';
import { CAMPOS, DATOS, OCULTAS } from './diccionario';
import { MODULOS } from './pantalla';
import { nombreDeCampo } from './textos';

// Santiago, 2026-11-22: Auditoría tiene que leerse en español en todo, sin nombres técnicos.
describe('el diccionario de Auditoría', () => {
  it('cada dato con nombre entra en el filtro de su módulo', () => {
    const delFiltro = new Set<string>(Object.values(MODULOS).flatMap((m) => m.tablas));
    expect(Object.keys(DATOS).filter((tabla) => !delFiltro.has(tabla))).toEqual([]);
  });

  it('los controles por tipo de venta del cierre son de Caja', () => {
    expect(DATOS.controles_de_cierre).toEqual({ modulo: 'Caja', dato: 'Tipo de venta controlado' });
    expect(MODULOS.caja.tablas).toContain('controles_de_cierre');
  });

  it('los ajustes de caja ya no se llaman solo tolerancia', () => {
    expect(DATOS.configuracion_de_caja!.dato).toBe('Ajustes de caja');
  });

  it.each([
    ['diferencia_grande_centavos', 'Diferencia grande'],
    ['se_controla_en_el_cierre', 'Se controla en el cierre'],
    ['hora_cierre_mediodia', 'Cierre del mediodía'],
    ['hora_cierre_noche', 'Cierre de la noche'],
    ['motivo_edicion', 'Motivo de la edición'],
    ['motivo_descuento', 'Motivo del descuento'],
    ['motivo_precio', 'Motivo del precio'],
    ['descuento_tipo', 'Tipo de descuento'],
    ['descuento_porcentaje', 'Descuento (%)'],
    ['descuento_centavos', 'Descuento'],
    ['editada', 'Editada'],
    ['editada_por', 'Editada por'],
    ['fecha_edicion', 'Fecha de la edición'],
    ['en_la_caja', 'Cobrada en la caja'],
    ['precio_cambiado', 'Precio cambiado a mano'],
    ['surtida', 'Surtida'],
    ['costo_unitario_centavos', 'Costo por unidad'],
    ['gramos', 'Gramos'],
    ['postergado_por', 'Postergado por'],
    ['anulado_por', 'Anulado por'],
    ['clave', 'Clave de carga'],
  ])('la columna %s se lee como «%s»', (columna, nombre) => {
    expect(nombreDeCampo(columna)).toBe(nombre);
    expect(CAMPOS[columna]).toBe(nombre);
  });
});

describe('el cambio de costo de una receta (pedido 141)', () => {
  it('el porcentaje tiene nombre y la fecha, que cambia en cada guardado, no se muestra', () => {
    expect(nombreDeCampo('cambio_de_costo_porcentaje')).toBe('Cambio del costo (%)');
    expect(OCULTAS.has('fecha_del_cambio_de_costo')).toBe(true);
  });
});
