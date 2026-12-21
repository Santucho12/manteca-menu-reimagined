import { describe, expect, it } from 'vitest';
import { lineaDeLaLista, queHizo, tablaDelCierre, tituloDelMovimiento } from './detalle';
import type { RegistroDeAuditoria } from './textos';

const ANA = '7a2d2f1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';
const CIERRE = '81db9d32-3d77-42da-a865-da4a7c8da6f4';
const CANAL = 'a4ad7087-0a35-409d-88b9-9839ea2a12d9';
const CATEGORIA = '6f1c1e0a-2b1d-4c1e-9a6b-1f2e3d4c5b6a';
const nombres = new Map([
  [ANA, 'Ana'],
  [CIERRE, 'Cierre del 21/11/2026'],
  [CANAL, 'PedidosYa'],
  [CATEGORIA, 'Mercadería'],
]);

const registro = (r: Partial<RegistroDeAuditoria>): RegistroDeAuditoria => ({
  id: 1,
  fecha: '2026-11-21T23:53:00Z',
  tabla: 'retiros_de_caja',
  registro_id: 'x',
  accion: 'alta',
  usuario_id: ANA,
  antes: null,
  despues: null,
  motivo: null,
  ...r,
});

// Santiago, 2026-11-22: la lista y el detalle de Auditoría dicen qué pasó, con los datos.
describe('lineaDeLaLista', () => {
  it('un retiro dice cuánto y quién', () => {
    const alta = registro({
      despues: { monto_centavos: 100000, quien: 'Ian', cierre_id: CIERRE },
    });
    expect(lineaDeLaLista(alta, nombres)).toBe('Monto: $1.000,00 · Quién retiró: Ian');
  });

  it('un tipo de venta controlado dice cuál y cuánto facturó', () => {
    const alta = registro({
      tabla: 'controles_de_cierre',
      despues: { canal_id: CANAL, total_centavos: 900000, cantidad: 3 },
    });
    expect(lineaDeLaLista(alta, nombres)).toBe(
      'Tipo de venta: PedidosYa · Total: $9.000,00 · Cantidad: 3',
    );
  });

  it('un cambio muestra de qué a qué, y cuántos más', () => {
    const cambio = registro({
      tabla: 'gastos',
      accion: 'cambio',
      antes: { monto_centavos: 250000, descripcion: 'Luz', fecha: '2026-11-01' },
      despues: { monto_centavos: 300000, descripcion: 'Luz y gas', fecha: '2026-11-02' },
    });
    expect(lineaDeLaLista(cambio, nombres)).toBe(
      'Monto: $2.500,00 → $3.000,00 · Descripción: Luz → Luz y gas y 1 más',
    );
  });

  it('una anulación muestra el motivo', () => {
    const anulacion = registro({
      tabla: 'gastos',
      accion: 'anulacion',
      motivo: 'Cargado por error',
    });
    expect(lineaDeLaLista(anulacion, nombres)).toBe('Motivo: Cargado por error');
  });

  // Pedido 243: «Lo que se le compra cargado» o «Recargos cargados», sin decir de qué.
  it.each([
    [
      'proveedores_de_formas',
      { proveedor_id: ANA, forma_de_compra_id: CANAL },
      'Proveedor: Ana · Forma de compra: PedidosYa',
    ],
    [
      'formas_apagadas',
      { producto_id: ANA, presentacion_id: CANAL },
      'Producto: Ana · Presentación: PedidosYa',
    ],
    [
      'renglones_de_receta',
      { insumo_id: CATEGORIA, cantidad: 500 },
      'Insumo: Mercadería · Cantidad: 500',
    ],
    [
      'configuracion_de_costos',
      { recargo_minimo_porcentaje: 100, recargo_objetivo_porcentaje: 200 },
      'Recargo mínimo: 100 · Recargo objetivo: 200',
    ],
  ])('%s dice de qué es', (tabla, despues, linea) => {
    expect(lineaDeLaLista(registro({ tabla, despues }), nombres)).toBe(linea);
  });

  it('una tabla sin ficha propia muestra sus primeros datos útiles', () => {
    const alta = registro({
      tabla: 'proveedores',
      despues: { id: 'i', nombre: 'La Serenísima', telefono: '1111', local_id: 'l' },
    });
    expect(lineaDeLaLista(alta, nombres)).toBe('Nombre: La Serenísima · Teléfono: 1111');
  });
});

describe('queHizo', () => {
  it('cuenta un retiro con su monto, quién retiró y de qué cierre', () => {
    const alta = registro({
      despues: { monto_centavos: 100000, quien: 'Ian', cierre_id: CIERRE },
    });
    expect(queHizo(alta, nombres)).toEqual([
      'Retiró $1.000,00 de la caja (retiró Ian), en Cierre del 21/11/2026.',
    ]);
  });

  it('cuenta un gasto con su categoría y fecha', () => {
    const alta = registro({
      tabla: 'gastos',
      despues: {
        monto_centavos: 250000,
        descripcion: 'Harina',
        categoria_id: CATEGORIA,
        fecha: '2026-11-20',
      },
    });
    expect(queHizo(alta, nombres)).toEqual([
      'Cargó un gasto de $2.500,00: Harina, en la categoría Mercadería, del 20/11/2026.',
    ]);
  });

  it('cuenta cada campo cambiado en una frase', () => {
    const cambio = registro({
      tabla: 'cierres_de_caja',
      accion: 'cambio',
      antes: { efectivo_centavos: 4100000, queda_en_caja_centavos: 1050000 },
      despues: { efectivo_centavos: 100000, queda_en_caja_centavos: 100000 },
    });
    expect(queHizo(cambio, nombres)).toEqual([
      'Cambió Efectivo contado de $41.000,00 a $1.000,00; Queda en la caja de $10.500,00 a $1.000,00.',
    ]);
  });

  it('cuenta una anulación con su motivo y las horas de cierre como hora', () => {
    const anulacion = registro({ tabla: 'ventas', accion: 'anulacion', motivo: 'Error de carga' });
    expect(queHizo(anulacion, nombres)).toEqual(['Anuló la venta.', 'Motivo: Error de carga.']);
    const horas = registro({
      tabla: 'configuracion_de_caja',
      accion: 'cambio',
      antes: { hora_cierre_noche: '22:45:00' },
      despues: { hora_cierre_noche: '23:59:00' },
    });
    expect(queHizo(horas, nombres)).toEqual(['Cambió Cierre de la noche de 22:45 a 23:59.']);
  });

  it('una tabla sin relato propio cuenta lo cargado con sus datos', () => {
    const alta = registro({
      tabla: 'proveedores',
      despues: { nombre: 'La Serenísima', telefono: '1111' },
    });
    expect(queHizo(alta, nombres)).toEqual([
      'Cargó un proveedor con: Nombre: La Serenísima · Teléfono: 1111.',
    ]);
  });
});

describe('tituloDelMovimiento', () => {
  const titulo = (tabla: string, accion: string) =>
    tituloDelMovimiento(registro({ tabla, accion }));

  it('dice qué dato y qué le pasó, concordando el género', () => {
    expect(titulo('retiros_de_caja', 'alta')).toBe('Retiro cargado');
    expect(titulo('ventas', 'alta')).toBe('Venta cargada');
    expect(titulo('gastos', 'cambio')).toBe('Gasto modificado');
    expect(titulo('ventas', 'anulacion')).toBe('Venta anulada');
    expect(titulo('proveedores', 'desactivacion')).toBe('Proveedor desactivado');
    expect(titulo('precios', 'reactivacion')).toBe('Precio reactivado');
    expect(titulo('postergaciones_de_cierre', 'alta')).toBe('Postergación del cierre cargada');
    expect(titulo('costos_de_presentacion', 'cambio')).toBe('Packaging modificado');
  });

  it('las contraseñas y la subida del Excel tienen su título', () => {
    expect(titulo('perfiles', 'reseteo_de_contrasena')).toBe('Contraseña reseteada');
    expect(titulo('perfiles', 'cambio_de_contrasena')).toBe('Contraseña cambiada');
    expect(titulo('ventas', 'importacion')).toBe('Excel de Fudo subido');
  });
});

describe('una venta es una sola tarjeta', () => {
  it('cuenta lo que llevó y cómo se pagó', () => {
    const alta = registro({
      tabla: 'ventas',
      despues: { total_centavos: 840000, fecha: '2026-11-21', turno: 2 },
      contexto: {
        hijos: [
          { tabla: 'renglones_de_venta', descripcion: 'Medialuna · Docena', cantidad: 1 },
          { tabla: 'pagos_de_venta', medio: 'efectivo', monto_centavos: 840000 },
        ],
      },
    });
    expect(queHizo(alta, nombres)).toEqual([
      'Cobró una venta de $8.400,00 el 21/11/2026, en el turno Noche. Llevó: Medialuna · Docena × 1. Pagó: Efectivo $8.400,00.',
    ]);
  });
});

describe('un cierre es una sola tarjeta', () => {
  it('cuenta el cierre con lo que se cargó junto con él', () => {
    const CANAL2 = 'b4ad7087-0a35-409d-88b9-9839ea2a12d9';
    const alta = registro({
      tabla: 'cierres_de_caja',
      despues: {
        fecha: '2026-11-21',
        turno: 2,
        efectivo_centavos: 5050000,
        fondo_inicial_centavos: 2000000,
        queda_en_caja_centavos: 1050000,
      },
      contexto: {
        hijos: [
          { tabla: 'retiros_de_caja', monto_centavos: 4000000, quien: 'kevin dueño' },
          { tabla: 'controles_de_cierre', canal_id: CANAL2, total_centavos: 0 },
        ],
      },
    });
    expect(queHizo(alta, new Map([[CANAL2, 'Cheaf']]))).toEqual([
      'Cargó el cierre de la Noche del 21/11/2026.',
      'Efectivo contado: $50.500,00 · Fondo inicial: $20.000,00 · Queda en la caja: $10.500,00.',
      'Retiros: $40.000,00 (kevin dueño).',
      'Facturado por tipo de venta: Cheaf $0,00.',
    ]);
  });
});

describe('tablaDelCierre', () => {
  it('un cierre cargado es una tabla de conceptos y valores; lo demás no', () => {
    const alta = registro({
      tabla: 'cierres_de_caja',
      despues: { fecha: '2026-11-21', turno: 2, efectivo_centavos: 1500000 },
      contexto: {
        hijos: [
          { tabla: 'retiros_de_caja', monto_centavos: 100000, quien: 'ian' },
          { tabla: 'retiros_de_caja', monto_centavos: 100000, quien: 'ian' },
        ],
      },
    });
    expect(tablaDelCierre(alta, nombres)).toEqual([
      { concepto: 'Turno', valores: ['Noche del 21/11/2026'] },
      { concepto: 'Efectivo contado', valores: ['$15.000,00'] },
      { concepto: 'Retiros', valores: ['$1.000,00 (ian)', '$1.000,00 (ian)'] },
    ]);
    expect(tablaDelCierre(registro({}), nombres)).toBeNull();
  });
});

// Pedido 243: «Precio modificado — Monto: $1 → $2» no decía de qué producto, y una venta anulada
// no decía cuál ni de cuánto.
describe('cada movimiento dice de qué es', () => {
  const PRODUCTO = 'c1a87b1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';
  const PROVEEDOR = 'd1a87b1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';
  const con = new Map([
    [PRODUCTO, 'Medialuna'],
    [PROVEEDOR, 'Molino Sur'],
  ]);

  it('un cambio de precio, el producto', () => {
    const precio = registro({
      tabla: 'precios',
      accion: 'cambio',
      antes: { monto_centavos: 100000 },
      despues: { monto_centavos: 120000 },
      contexto: { producto_id: PRODUCTO },
    });
    expect(lineaDeLaLista(precio, con)).toBe('Medialuna · Monto: $1.000,00 → $1.200,00');
  });

  it('una venta anulada, cuál y de cuánto', () => {
    const anulada = registro({
      tabla: 'ventas',
      accion: 'anulacion',
      motivo: 'Se arrepintió',
      contexto: { fecha: '2026-11-21', total_centavos: 840000 },
    });
    expect(lineaDeLaLista(anulada, con)).toBe('Del 21/11/2026, $8.400,00 · Motivo: Se arrepintió');
    expect(queHizo(anulada, con)).toEqual([
      'Anuló la venta del 21/11/2026, de $8.400,00.',
      'Motivo: Se arrepintió.',
    ]);
  });

  it('una compra es una sola tarjeta: a quién, cuánto y qué trajo', () => {
    const FORMA = 'e1a87b1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';
    const compra = registro({
      tabla: 'compras',
      despues: { proveedor_id: PROVEEDOR, fecha: '2026-11-21', total_centavos: 6000000 },
      contexto: {
        hijos: [{ tabla: 'renglones_de_compra', forma_de_compra_id: FORMA, cantidad: 2 }],
      },
    });
    const nombresDeLaCompra = new Map([...con, [FORMA, 'Harina · Bolsa de 25 kg']]);
    expect(lineaDeLaLista(compra, nombresDeLaCompra)).toBe(
      'Proveedor: Molino Sur · Total: $60.000,00 · Trajo: 2 × Harina · Bolsa de 25 kg',
    );
    expect(queHizo(compra, nombresDeLaCompra)).toEqual([
      'Cargó una compra a Molino Sur del 21/11/2026, por $60.000,00. Trajo: 2 × Harina · Bolsa de 25 kg.',
    ]);
  });

  it('lo que se da de baja', () => {
    const baja = registro({
      tabla: 'canales_de_venta',
      accion: 'baja',
      antes: { nombre: 'Cheaf' },
    });
    expect(tituloDelMovimiento(baja)).toBe('Tipo de venta dado de baja');
    expect(tituloDelMovimiento(registro({ tabla: 'ventas', accion: 'baja' }))).toBe(
      'Venta dada de baja',
    );
    expect(queHizo(baja, con)).toEqual(['Dio de baja el tipo de venta · Cheaf.']);
    expect(lineaDeLaLista(baja, con)).toBe('Cheaf');
  });

  it('una contraseña no se «anula»', () => {
    const de = (accion: string) =>
      queHizo(registro({ tabla: 'perfiles', registro_id: ANA, accion }), nombres);
    expect(de('reseteo_de_contrasena')).toEqual(['Reseteó la contraseña de Ana.']);
    expect(de('cambio_de_contrasena')).toEqual(['Cambió la contraseña de Ana.']);
  });

  it('si no cambió nada de lo que se muestra, lo dice', () => {
    const interno = registro({
      tabla: 'gastos',
      accion: 'cambio',
      antes: { busqueda: 'a' },
      despues: { busqueda: 'b' },
    });
    expect(queHizo(interno, nombres)).toEqual(['Cambió un dato interno, que no se muestra.']);
    expect(lineaDeLaLista(interno, nombres)).toBe('Un dato interno, que no se muestra');
  });
});
