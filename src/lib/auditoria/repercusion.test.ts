import { describe, expect, it } from 'vitest';
import { repercusionDe } from './repercusion';
import { quienFue, type RegistroDeAuditoria } from './textos';

const ANA = '7a2d2f1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';
const CAJA = '20ac6ca4-ac36-4371-8525-a27830ec20e6';
const nombres = new Map([
  [ANA, 'Ana'],
  [CAJA, 'Ejemplo Caja'],
]);

const registro = (r: Partial<RegistroDeAuditoria>): RegistroDeAuditoria => ({
  id: 1,
  fecha: '2026-11-21T19:16:00Z',
  tabla: 'ventas',
  registro_id: 'x',
  accion: 'alta',
  usuario_id: ANA,
  antes: null,
  despues: null,
  motivo: null,
  ...r,
});

// Santiago, 2026-11-22: el detalle dice qué se hizo, quién, cuándo y en qué repercutió.
describe('quienFue', () => {
  it('la persona de la sesión; si no hay, quien cargó el dato; si no, el sistema', () => {
    expect(quienFue(registro({}), nombres)).toBe('Ana');
    expect(quienFue(registro({ usuario_id: null, despues: { creado_por: CAJA } }), nombres)).toBe(
      'Ejemplo Caja',
    );
    expect(quienFue(registro({ usuario_id: null, despues: { cargado_por: CAJA } }), nombres)).toBe(
      'Ejemplo Caja',
    );
    expect(quienFue(registro({ usuario_id: null }), nombres)).toBe('El sistema');
  });
});

describe('repercusionDe', () => {
  it('una venta suma a las ventas y entra en lo esperado del cierre de su turno', () => {
    const alta = registro({
      despues: { total_centavos: 300000, fecha: '2026-11-21', turno: 1, en_la_caja: true },
    });
    expect(repercusionDe(alta, nombres)).toEqual([
      'Suma $3.000,00 a las ventas del 21/11/2026.',
      'Entra en lo esperado del cierre del Mediodía del 21/11/2026.',
    ]);
  });

  it('una venta que no pasó por la caja no toca lo esperado', () => {
    const alta = registro({
      despues: { total_centavos: 300000, fecha: '2026-11-21', turno: 2, en_la_caja: false },
    });
    expect(repercusionDe(alta, nombres)[1]).toBe(
      'No pasó por la caja: no cambia lo esperado del cierre.',
    );
  });

  it('anular una venta o un gasto deja de contarlos', () => {
    expect(repercusionDe(registro({ accion: 'anulacion' }), nombres)[0]).toContain(
      'Deja de contar en las ventas',
    );
    expect(repercusionDe(registro({ tabla: 'gastos', accion: 'anulacion' }), nombres)[0]).toContain(
      'Deja de contar en el balance',
    );
  });

  it('un cierre cargado queda fijo, se calcula y deja lo que queda para el turno siguiente', () => {
    const alta = registro({
      tabla: 'cierres_de_caja',
      despues: {
        fecha: '2026-11-21',
        turno: 2,
        queda_en_caja_centavos: 1050000,
      },
      contexto: { hijos: [{ tabla: 'gastos', monto_centavos: 250000, descripcion: 'Harina' }] },
    });
    expect(repercusionDe(alta, nombres)).toEqual([
      'Queda cargado el cierre de la Noche del 21/11/2026: no se puede cargar otro de ese turno.',
      'Su resultado (cierra o con diferencia) se calcula contra las ventas del turno.',
      'Los gastos con la caja pasaron a Gastos, para clasificar.',
      'Lo que queda en la caja ($10.500,00) es el fondo inicial del turno siguiente.',
    ]);
  });

  it('un cierre anulado libera el turno', () => {
    const anulacion = registro({ tabla: 'cierres_de_caja', accion: 'anulacion' });
    expect(repercusionDe(anulacion, nombres)).toContain(
      'El turno queda libre para cargar el cierre de nuevo.',
    );
  });

  it('los ajustes de caja explican qué cambia en el mostrador', () => {
    const horas = registro({
      tabla: 'configuracion_de_caja',
      accion: 'cambio',
      antes: { hora_cierre_noche: '23:00:00' },
      despues: { hora_cierre_noche: '19:19:00', tolerancia_centavos: 100000 },
    });
    expect(repercusionDe(horas, nombres)).toEqual([
      'Vender se traba a esa hora hasta cargar el cierre del turno.',
      'Una diferencia menor a ese monto figura como «cierra».',
    ]);
  });

  it('lo que no tiene repercusión conocida no inventa ninguna', () => {
    expect(repercusionDe(registro({ tabla: 'proveedores' }), nombres)).toEqual([]);
  });
});
