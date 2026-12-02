import { describe, expect, it } from 'vitest';
import {
  esquemaAltaDeProveedor,
  esquemaPrecioDeUnion,
  esquemaUnionesDelAlta,
  esquemaUnionesNuevas,
  opcionesDeFormas,
  resumenDeLoQueLeCompras,
  precioDeUnionParaLaBase,
  textoDeLoQueLeCompras,
  unionesElegidas,
  unionesParaLaBase,
} from './loQueLeCompras';

const PROVEEDOR = '0b8f3c2e-5d1a-4c7e-9f2b-1a2b3c4d5e6f';
const HARINA = '1b8f3c2e-5d1a-4c7e-9f2b-1a2b3c4d5e6f';
const AZUCAR = '2b8f3c2e-5d1a-4c7e-9f2b-1a2b3c4d5e6f';

describe('esquemaUnionesNuevas: lo que se le compra a un proveedor, varias de una vez', () => {
  it('pasa a la base con el precio en centavos, y sin precio queda nulo', () => {
    const datos = esquemaUnionesNuevas.parse({
      uniones: [
        { formaId: HARINA, precio: '32.000' },
        { formaId: AZUCAR, precio: '' },
      ],
    });
    expect(unionesParaLaBase(PROVEEDOR, datos)).toEqual([
      {
        proveedor_id: PROVEEDOR,
        forma_de_compra_id: HARINA,
        precio_referencia_centavos: 3_200_000,
      },
      { proveedor_id: PROVEEDOR, forma_de_compra_id: AZUCAR, precio_referencia_centavos: null },
    ]);
  });

  it('pide elegir la forma de compra', () => {
    const datos = { uniones: [{ formaId: '', precio: '' }] };
    expect(esquemaUnionesNuevas.safeParse(datos).success).toBe(false);
  });

  it('no deja la misma forma dos veces en la tanda', () => {
    const uniones = [
      { formaId: HARINA, precio: '' },
      { formaId: HARINA, precio: '1.000' },
    ];
    expect(esquemaUnionesNuevas.safeParse({ uniones }).success).toBe(false);
  });

  it('rechaza un precio mal escrito', () => {
    const uniones = [{ formaId: HARINA, precio: '3.2' }];
    expect(esquemaUnionesNuevas.safeParse({ uniones }).success).toBe(false);
  });
});

describe('esquemaPrecioDeUnion', () => {
  it('cambia el precio de referencia, y vacio lo saca', () => {
    expect(precioDeUnionParaLaBase(esquemaPrecioDeUnion.parse({ precio: '6.200' }))).toEqual({
      precio_referencia_centavos: 620_000,
    });
    expect(precioDeUnionParaLaBase(esquemaPrecioDeUnion.parse({ precio: '' }))).toEqual({
      precio_referencia_centavos: null,
    });
  });
});

describe('esquemaUnionesDelAlta: lo que se le compra, al cargar el proveedor', () => {
  it('es opcional: las filas sin elegir no se guardan', () => {
    const datos = esquemaUnionesDelAlta.parse({
      uniones: [
        { formaId: '', precio: '' },
        { formaId: HARINA, precio: '32.000' },
      ],
    });
    expect(unionesElegidas(datos)).toEqual({ uniones: [{ formaId: HARINA, precio: '32.000' }] });
  });

  it('sin ninguna fila tambien pasa', () => {
    expect(esquemaUnionesDelAlta.safeParse({ uniones: [] }).success).toBe(true);
  });

  it('un precio sin elegir que se le compra pide elegirlo', () => {
    const resultado = esquemaUnionesDelAlta.safeParse({ uniones: [{ formaId: '', precio: '10' }] });
    expect(resultado.error?.issues[0]?.path).toEqual(['uniones', 0, 'formaId']);
  });

  it('no deja la misma forma dos veces', () => {
    const uniones = [
      { formaId: AZUCAR, precio: '' },
      { formaId: AZUCAR, precio: '' },
      { formaId: '', precio: '' },
      { formaId: '', precio: '' },
    ];
    const resultado = esquemaUnionesDelAlta.safeParse({ uniones });
    expect(resultado.error?.issues.map((i) => i.message)).toEqual([
      'Hay una forma de compra repetida.',
    ]);
  });
});

describe('opcionesDeFormas', () => {
  it('ofrece cada insumo en cada presentacion, con una primera para elegir', () => {
    expect(
      opcionesDeFormas([{ id: HARINA, insumo: 'Harina', comoSeCompra: 'Bolsa de 25 kg' }]),
    ).toEqual([
      { valor: '', texto: 'Elegí el insumo y cómo se compra' },
      { valor: HARINA, texto: 'Harina · Bolsa de 25 kg' },
    ]);
  });
});

describe('esquemaAltaDeProveedor', () => {
  it('junta los datos del proveedor con lo que se le compra', () => {
    const alta = {
      nombre: 'Molino',
      telefono: '',
      ubicacion: '',
      observaciones: '',
      uniones: [{ formaId: HARINA, precio: '' }],
    };
    expect(esquemaAltaDeProveedor.parse(alta)).toEqual(alta);
    expect(esquemaAltaDeProveedor.safeParse({ ...alta, nombre: '' }).success).toBe(false);
  });
});

describe('textoDeLoQueLeCompras', () => {
  it('cuenta lo elegido en la vista previa', () => {
    expect(textoDeLoQueLeCompras(0)).toBe('Qué le comprás: elegilo abajo');
    expect(textoDeLoQueLeCompras(1)).toBe('Le comprás 1 cosa');
    expect(textoDeLoQueLeCompras(3)).toBe('Le comprás 3 cosas');
  });
});

describe('resumenDeLoQueLeCompras', () => {
  const union = (nombre: string, activo = true) => ({
    activo,
    formas_de_compra: { insumos: { nombre } },
  });

  it('los insumos que se le compran hoy, sin repetir y por nombre', () => {
    const uniones = [union('Harina'), union('Azúcar'), union('Harina'), union('Sal', false)];
    expect(resumenDeLoQueLeCompras('viejo', uniones)).toBe('Azúcar, Harina');
  });

  it('sin nada unido, queda lo que se escribia a mano antes', () => {
    expect(resumenDeLoQueLeCompras('Harina 000', [union('Sal', false)])).toBe('Harina 000');
    expect(resumenDeLoQueLeCompras(null, [])).toBeNull();
  });
});
