import { readFileSync } from 'node:fs';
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

// Las que figuran en supabase/schema.sql con su disparador, una por una o en la lista de un «foreach».
const ESQUEMA = readFileSync('supabase/schema.sql', 'utf8');
const AUDITADAS = new Set(
  [...ESQUEMA.matchAll(/trigger auditar after [a-z ]+ on public\.([a-z_]+)/g)].map((m) => m[1]!),
);

// Santiago, 2026-12-20 (pedido 238): estas tres se leían con su nombre técnico, en «Otros».
describe('las tablas que se auditan', () => {
  it('todas tienen nombre', () => {
    expect(AUDITADAS.size).toBeGreaterThan(10);
    expect([...AUDITADAS].filter((tabla) => !(tabla in DATOS))).toEqual([]);
  });

  it.each([
    ['formas_apagadas', 'Menú', 'Forma de venta apagada'],
    ['proveedores_de_formas', 'Proveedores', 'Lo que se le compra'],
    ['renglones_de_preparacion', 'Costos', 'Insumo de la preparación'],
    ['configuracion_de_costos', 'Costos', 'Recargos'],
  ])('%s es de %s: %s', (tabla, modulo, dato) => {
    expect(DATOS[tabla]).toEqual({ modulo, dato });
  });

  it('la preparación de un renglón tiene nombre', () => {
    expect(nombreDeCampo('preparacion_id')).toBe('Preparación');
  });
});

// Pedido 243: se leía «rinde_preparacion: 5 → 6». Cada columna que se audita tiene nombre, o es de
// las que no le dicen nada a una persona.
const TIPOS = readFileSync('src/lib/supabase/tipos.ts', 'utf8').replaceAll('\r', '');
function columnasDe(tabla: string): string[] {
  const desde = TIPOS.indexOf(`      ${tabla}: {\n        Row: {`);
  if (desde < 0) return [];
  const fin = TIPOS.indexOf('        }', desde);
  // Una función sobre la fila figura en los tipos como una columna más, y no se guarda en ella.
  const calculadas =
    /^        }\n        ComputedFields: (.+)$/m.exec(TIPOS.slice(fin, fin + 300))?.[1] ?? '';
  return [...TIPOS.slice(desde, fin).matchAll(/^          ([a-z_]+):/gm)]
    .map((m) => m[1]!)
    .filter((columna) => !calculadas.includes(`"${columna}"`));
}

describe('las columnas que se auditan', () => {
  it('todas tienen nombre', () => {
    expect(columnasDe('ventas')).toContain('total_centavos');
    const sinNombre = [...AUDITADAS].flatMap((tabla) =>
      columnasDe(tabla)
        .filter((c) => !(c in CAMPOS) && !OCULTAS.has(c))
        .map((c) => `${tabla}.${c}`),
    );
    expect(sinNombre).toEqual([]);
  });

  it('las de una venta que se descartó sin mandar también', () => {
    expect(nombreDeCampo('cobrada_en')).toBe('Cobrada');
    expect(nombreDeCampo('cobrada_por')).toBe('Cobrada por');
  });
});
