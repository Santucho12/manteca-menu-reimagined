import { describe, expect, it } from 'vitest';
import { avisosDeInicio } from '../inicio/avisos';
import { numeroDeCaja } from '../inicio/cierresParaAvisar';
import { AYUDAS } from '../panel/ayudas';
import { AYUDAS_DE_CAJA } from '../panel/ayudasDeCaja';
import { chipDeCierres, LIMITE_DE_CIERRES } from './cierresDelLocal';
import { movimientoDeLaBase, type FilaDeMovimiento } from './movimientos';
import { puedeAnotar } from './turnos';

// Revisión del módulo Caja (Santiago, 2026-11-26, pedido 126).
describe('el número de Caja en la barra', () => {
  it('suma también los turnos de ayer sin cierre, uno por turno', () => {
    const ayer = { fecha: '2026-11-25', turnos: [1, 2] };
    expect(numeroDeCaja({ cantidad: 2 }, { cantidad: 1 }, ayer)).toBe(5);
    expect(numeroDeCaja({ cantidad: 0 }, undefined, null)).toBe(0);
  });

  it('el aviso de ayer sin cierre cuenta en Caja, así al eliminarlo por hoy se descuenta', () => {
    const avisos = avisosDeInicio({
      conDiferencia: { cantidad: 0, desde: null },
      ayerSinCierre: { fecha: '2026-11-25', turnos: [1, 2] },
      pendientes: 0,
      sinClasificar: { cantidad: 0, desde: null, categoriaId: null },
    });
    expect(avisos).toMatchObject([{ seccion: 'caja', cantidad: 2 }]);
  });

  it('suma los cierres con diferencia y los que arrancaron con otro fondo', () => {
    expect(numeroDeCaja({ cantidad: 2 }, { cantidad: 1 })).toBe(3);
    expect(numeroDeCaja({ cantidad: 2 })).toBe(2);
  });
});

describe('Cierres, para la caja', () => {
  it('dice que son los últimos cuando la lista llega al tope, y si no cuántos hay', () => {
    expect(chipDeCierres(LIMITE_DE_CIERRES)).toBe('Últimos 60');
    expect(chipDeCierres(1)).toBe('1 Resultado');
  });
});

describe('Turno abierto', () => {
  it('no ofrece anotar con la caja de hoy ya cerrada', () => {
    expect(puedeAnotar({ motivo: 'cerrada' })).toBe(false);
    expect(puedeAnotar({ motivo: null })).toBe(true);
  });

  it('sabe si quien mira puede anular lo anotado', () => {
    const fila = { id: 'a', tipo: 'retiro', monto_centavos: 1, detalle: 'x' } as FilaDeMovimiento;
    expect(movimientoDeLaBase({ ...fila, puede_anular: false }).puedeAnular).toBe(false);
    expect(movimientoDeLaBase({ ...fila, puede_anular: true }).puedeAnular).toBe(true);
  });
});

const textoDe = (clave: 'caja' | 'control') =>
  AYUDAS_DE_CAJA[clave]!.temas.flatMap((tema) => tema.puntos).join(' ');

describe('los «Cómo funciona» de Caja', () => {
  it('el de la carga habla del turno, de quién cambia el comentario y del tope de Cierres', () => {
    const texto = textoDe('caja');
    expect(texto).toContain('comprobantes del turno');
    expect(texto).toContain('solo lo cambian el encargado o el admin');
    expect(texto).toContain('los de todo el local');
    expect(texto).toContain('los últimos 60');
    expect(texto).toContain('quien lo anotó');
    expect(texto).not.toContain('comprobantes del día');
    expect(texto).not.toContain('Después no se cambia');
  });

  it('el del control cuenta las columnas de la lista y los avisos de Inicio', () => {
    const texto = textoDe('control');
    for (const parte of ['Inició con', 'Cerró con', 'Retiros', 'Avisos en Inicio'].slice(0, 3))
      expect(texto).toContain(parte);
    expect(texto).toContain('ya cerró');
  });

  it('el de Inicio dice qué suma el número de Caja en el menú', () => {
    const inicio = AYUDAS.inicio.temas.flatMap((tema) => tema.puntos).join(' ');
    expect(inicio).toContain('El número de Caja');
    expect(inicio).toContain('los turnos de ayer sin cierre');
  });
});
