import { describe, expect, it } from 'vitest';
import {
  contenidoDeTexto,
  datosDeFormaParaEditar,
  esquemaFormaDeCompra,
  esquemaFormasNuevas,
  esquemaInsumo,
  formaParaLaBase,
  insumoParaLaBase,
} from './esquemas';

// La forma de compra no lleva proveedor ni precio: eso se une desde Proveedores (pedido 114).
const forma = { comoSeCompra: 'Bolsa de 25 kg', contenido: '25.000' };

describe('esquemaInsumo', () => {
  it('pide el nombre y una unidad de uso valida', () => {
    expect(esquemaInsumo.safeParse({ nombre: ' ', unidad: 'g', observaciones: '' }).success).toBe(
      false,
    );
    expect(
      esquemaInsumo.safeParse({ nombre: 'Harina', unidad: 'kg', observaciones: '' }).success,
    ).toBe(false);
  });

  it('pasa a la base sin espacios y con las observaciones vacias como nulo', () => {
    const datos = esquemaInsumo.parse({ nombre: ' Harina 000 ', unidad: 'g', observaciones: ' ' });
    expect(insumoParaLaBase(datos)).toEqual({
      nombre: 'Harina 000',
      unidad_de_uso: 'g',
      observaciones: null,
    });
  });
});

describe('contenidoDeTexto', () => {
  it.each([
    ['25000', 25000],
    ['25.000', 25000],
    ['1,5', 1.5],
    ['0,125', 0.125],
    ['30', 30],
  ])('entiende %s', (texto, esperado) => {
    expect(contenidoDeTexto(texto)).toBe(esperado);
  });

  it.each(['0', '', 'mucho', '1.5', '1,2345', '25.00', '-3'])('rechaza %s', (texto) => {
    expect(contenidoDeTexto(texto)).toBeUndefined();
  });
});

describe('esquemaFormaDeCompra', () => {
  it('acepta una forma y la pasa a la base, sin proveedor ni precio', () => {
    expect(formaParaLaBase(esquemaFormaDeCompra.parse(forma))).toEqual({
      como_se_compra: 'Bolsa de 25 kg',
      contenido: 25000,
    });
  });

  it('rechaza un contenido que no se entiende', () => {
    const resultado = esquemaFormaDeCompra.safeParse({ ...forma, contenido: '0' });
    expect(resultado.error!.issues.map((error) => error.path[0])).toEqual(['contenido']);
  });

  it('pide como se compra', () => {
    expect(esquemaFormaDeCompra.safeParse({ ...forma, comoSeCompra: ' ' }).success).toBe(false);
  });

  it('la edicion muestra el contenido como se escribe', () => {
    expect(datosDeFormaParaEditar({ como_se_compra: 'Bidón', contenido: 1500.5 })).toEqual({
      comoSeCompra: 'Bidón',
      contenido: '1.500,5',
    });
  });
});

describe('esquemaFormasNuevas', () => {
  it('carga varias de una vez', () => {
    const maple = { comoSeCompra: 'Maple de 30', contenido: '30' };
    expect(esquemaFormasNuevas.parse({ formas: [forma, maple] }).formas).toHaveLength(2);
  });

  it('pide al menos una', () => {
    expect(esquemaFormasNuevas.safeParse({ formas: [] }).success).toBe(false);
  });

  it('no deja cargar dos veces la misma en la misma tanda', () => {
    const otra = { comoSeCompra: ' bolsa de 25 KG ', contenido: '25.000' };
    expect(esquemaFormasNuevas.safeParse({ formas: [forma, otra] }).success).toBe(false);
  });
});
