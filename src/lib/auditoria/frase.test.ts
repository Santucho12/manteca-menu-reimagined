import { describe, expect, it } from 'vitest';
import { fraseDe } from './frase';
import type { RegistroDeAuditoria } from './textos';

const ANA = '7a2d2f1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';
const PROV = '6f1c1e0a-2b1d-4c1e-9a6b-1f2e3d4c5b6a';
const nombres = new Map([
  [ANA, 'Ana'],
  [PROV, 'La Serenísima'],
]);

const registro = (r: Partial<RegistroDeAuditoria>): RegistroDeAuditoria => ({
  id: 1,
  fecha: '2026-11-20T15:30:00Z',
  tabla: 'proveedores',
  registro_id: PROV,
  accion: 'alta',
  usuario_id: ANA,
  antes: null,
  despues: null,
  motivo: null,
  ...r,
});

// Santiago, 2026-11-22: el detalle de Auditoría abre con una frase que dice qué pasó, sin leer la tabla.
describe('fraseDe', () => {
  it('un alta dice quién cargó qué', () => {
    expect(fraseDe(registro({}), nombres)).toBe('Ana cargó: Proveedor · La Serenísima.');
  });

  it('un cambio nombra los campos que cambiaron', () => {
    const cambio = registro({
      accion: 'cambio',
      antes: { telefono: '1' },
      despues: { telefono: '2', observaciones: 'x' },
    });
    expect(fraseDe(cambio, nombres)).toBe(
      'Ana cambió: Proveedor · La Serenísima (Teléfono, Observaciones).',
    );
  });

  it('una anulación suma el motivo', () => {
    const anulacion = registro({ tabla: 'ventas', accion: 'anulacion', motivo: 'Error de carga' });
    expect(fraseDe(anulacion, nombres)).toBe('Ana anuló: Venta. Motivo: Error de carga.');
  });

  it('desactivar y reactivar', () => {
    expect(fraseDe(registro({ accion: 'desactivacion' }), nombres)).toBe(
      'Ana desactivó: Proveedor · La Serenísima.',
    );
    expect(fraseDe(registro({ accion: 'reactivacion' }), nombres)).toBe(
      'Ana reactivó: Proveedor · La Serenísima.',
    );
  });

  it('un proceso automático lo hace el sistema', () => {
    expect(fraseDe(registro({ usuario_id: null }), nombres)).toBe(
      'El sistema cargó: Proveedor · La Serenísima.',
    );
  });

  it('las contraseñas y la subida del Excel tienen su frase', () => {
    expect(fraseDe(registro({ tabla: 'perfiles', accion: 'reseteo_de_contrasena' }), nombres)).toBe(
      'Ana reseteó una contraseña.',
    );
    expect(fraseDe(registro({ tabla: 'perfiles', accion: 'cambio_de_contrasena' }), nombres)).toBe(
      'Ana cambió su contraseña.',
    );
    const subida = registro({
      tabla: 'ventas',
      accion: 'importacion',
      despues: { desde: '2026-11-01', hasta: '2026-11-07' },
    });
    expect(fraseDe(subida, nombres)).toBe('Ana subió el Excel de Fudo: 01/11/2026 al 07/11/2026.');
  });
});
