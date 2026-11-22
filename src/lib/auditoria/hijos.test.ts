import { describe, expect, it } from 'vitest';
import { resumenDeHijos } from './hijos';

describe('resumenDeHijos', () => {
  const CANAL = 'a4ad7087-0a35-409d-88b9-9839ea2a12d9';
  const nombres = new Map([[CANAL, 'PedidosYa']]);

  it('cuenta lo que se cargó junto con un cierre, en una línea por cosa', () => {
    const hijos = [
      { tabla: 'controles_de_cierre', canal_id: CANAL, total_centavos: 900000 },
      { tabla: 'retiros_de_caja', monto_centavos: 4000000, quien: 'kevin dueño' },
      { tabla: 'ingresos_de_caja', monto_centavos: 100000, detalle: 'cambio' },
      { tabla: 'gastos', monto_centavos: 250000, descripcion: 'Harina' },
    ];
    expect(resumenDeHijos({ hijos }, nombres)).toEqual({
      tipos: 'PedidosYa $9.000,00',
      retiros: '$40.000,00 (kevin dueño)',
      ingresos: '$1.000,00 (cambio)',
      gastos: '$2.500,00 Harina',
    });
  });

  it('cuenta lo que llevó y cómo se pagó una venta, y no inventa lo que no hay', () => {
    const hijos = [
      { tabla: 'renglones_de_venta', descripcion: 'Café', cantidad: 2 },
      { tabla: 'pagos_de_venta', medio: 'efectivo', monto_centavos: 840000 },
    ];
    expect(resumenDeHijos({ hijos }, nombres)).toEqual({
      productos: 'Café × 2',
      pagos: 'Efectivo $8.400,00',
    });
    expect(resumenDeHijos(null, nombres)).toEqual({});
  });
});
