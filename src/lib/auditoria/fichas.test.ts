import { describe, expect, it } from 'vitest';
import { lineaDeLaLista } from './detalle';
import type { RegistroDeAuditoria } from './textos';

const ANA = '7a2d2f1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';
const FORMA = 'a4ad7087-0a35-409d-88b9-9839ea2a12d9';
const INSUMO = '6f1c1e0a-2b1d-4c1e-9a6b-1f2e3d4c5b6a';
const nombres = new Map([
  [ANA, 'Ana'],
  [FORMA, 'Bolsa de 25 kg'],
  [INSUMO, 'Harina 000'],
]);
const ALTA: RegistroDeAuditoria = {
  id: 1,
  fecha: '2026-12-21T23:53:00Z',
  tabla: 'recetas',
  registro_id: 'x',
  accion: 'alta',
  usuario_id: ANA,
  antes: null,
  despues: null,
  motivo: null,
};

describe('las tarjetas de Auditoría', () => {
  // Pedido 243: «Lo que se le compra cargado» o «Recargos cargados», sin decir de qué.
  it.each([
    [
      'proveedores_de_formas',
      { proveedor_id: ANA, forma_de_compra_id: FORMA },
      'Proveedor: Ana · Forma de compra: Bolsa de 25 kg',
    ],
    [
      'formas_apagadas',
      { producto_id: ANA, presentacion_id: FORMA },
      'Producto: Ana · Presentación: Bolsa de 25 kg',
    ],
    [
      'renglones_de_receta',
      { insumo_id: INSUMO, cantidad: 500 },
      'Insumo: Harina 000 · Cantidad: 500',
    ],
    [
      'configuracion_de_costos',
      { recargo_minimo_porcentaje: 100, recargo_objetivo_porcentaje: 200 },
      'Recargo mínimo: 100 · Recargo objetivo: 200',
    ],
  ])('%s dice de qué es', (tabla, despues, linea) => {
    const registro = { ...ALTA, tabla, despues };
    expect(lineaDeLaLista(registro, nombres)).toBe(linea);
  });
});
