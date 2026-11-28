import { describe, expect, it } from 'vitest';
import {
  descuentosPorMotivo,
  lineasNoCobradas,
  totalesNoCobrados,
  type NoCobradoLeido,
} from './noCobrado';

const fila = (f: Partial<NoCobradoLeido>): NoCobradoLeido => ({
  venta_id: 'v',
  fecha: '2017-05-08',
  cerrada_en: null,
  persona: 'Caja',
  total_centavos: 100000,
  descuento_centavos: 0,
  motivo_descuento: null,
  bajado_centavos: 0,
  motivo_precio: null,
  anulada: false,
  anulada_por: null,
  motivo_anulacion: null,
  editada: false,
  editada_por: null,
  motivo_edicion: null,
  ...f,
});

const FILAS = [
  fila({
    venta_id: 'v2',
    cerrada_en: '2017-05-08T23:10:00Z',
    persona: 'Admin',
    descuento_centavos: 15000,
    motivo_descuento: 'Cliente frecuente',
    bajado_centavos: 50000,
    motivo_precio: 'Promo',
  }),
  fila({ venta_id: 'v9', descuento_centavos: 5000, motivo_descuento: '  cliente   FRECUENTE ' }),
  fila({ venta_id: 'v8', descuento_centavos: 100 }),
  fila({
    venta_id: 'v5',
    total_centavos: 300000,
    anulada: true,
    anulada_por: 'Admin',
    motivo_anulacion: 'Cargada dos veces',
  }),
  fila({ venta_id: 'v3', editada: true, editada_por: 'Caja', motivo_edicion: 'Me equivoqué' }),
];

describe('totalesNoCobrados', () => {
  it('suma descuentos, precios bajados y anuladas, y cuenta las editadas', () => {
    expect(totalesNoCobrados(FILAS)).toEqual({
      descuentoCentavos: 20100,
      descuentos: 3,
      bajadoCentavos: 50000,
      bajados: 1,
      anuladoCentavos: 300000,
      anuladas: 1,
      editadas: 1,
      totalCentavos: 370100,
    });
  });
});

describe('descuentosPorMotivo', () => {
  it('junta el mismo motivo sin importar mayúsculas ni espacios; sin motivo va aparte', () => {
    expect(descuentosPorMotivo(FILAS)).toEqual([
      { clave: 'cliente frecuente', motivo: 'Cliente frecuente', ventas: 2, montoCentavos: 20000 },
      { clave: '', motivo: 'Sin motivo', ventas: 1, montoCentavos: 100 },
    ]);
  });
});

describe('lineasNoCobradas', () => {
  it('cada venta dice qué se dejó de cobrar, quién y por qué', () => {
    const [v2, , , v5, v3] = lineasNoCobradas(FILAS);
    expect(v2).toEqual({
      clave: 'v2',
      fecha: '08/05/2017',
      hora: '20:10',
      persona: 'Admin',
      detalle: ['Descuento de $150,00: Cliente frecuente', 'Precio bajado $500,00: Promo'],
      montoCentavos: 65000,
    });
    expect(v5).toMatchObject({
      detalle: ['Anulada por Admin: Cargada dos veces'],
      montoCentavos: 300000,
    });
    expect(v3).toMatchObject({ detalle: ['Editada por Caja: Me equivoqué'], montoCentavos: 0 });
  });
});
