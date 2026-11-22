import { describe, expect, it } from 'vitest';
import {
  enlaceDeProveedores,
  filasConPagado,
  textoDePorPagar,
  filtrosDeProveedores,
  totalesDeProveedores,
  vacioDeProveedores,
} from './pantalla';

describe('filtros de la lista de proveedores', () => {
  it('lee la busqueda, el estado y la pagina de la URL', () => {
    expect(filtrosDeProveedores({ q: ' molino ', desactivados: '1', pagina: '2' })).toEqual({
      busqueda: 'molino',
      desactivados: true,
      pagina: 2,
    });
  });

  it('sin parametros: activos, sin busqueda, primera pagina', () => {
    expect(filtrosDeProveedores({})).toEqual({ busqueda: null, desactivados: false, pagina: 1 });
  });

  it('arma el enlace con lo que haga falta', () => {
    expect(enlaceDeProveedores({ busqueda: null, desactivados: false, pagina: 1 })).toBe(
      '/admin/proveedores',
    );
    expect(enlaceDeProveedores({ busqueda: 'harina sur', desactivados: true, pagina: 3 })).toBe(
      '/admin/proveedores?q=harina+sur&desactivados=1&pagina=3',
    );
  });
});

describe('filasConPagado', () => {
  const fila = { id: 'p1', nombre: 'Molino', telefono: null, que_compra: null, activo: true };

  it('suma a cada proveedor lo pagado en el mes, o cero si no tiene gastos', () => {
    const filas = [fila, { ...fila, id: 'p2' }];
    const resultado = filasConPagado(filas, new Map([['p1', 300000]]));
    expect(resultado.map((f) => f.pagadoCentavos)).toEqual([300000, 0]);
  });

  it('suma tambien lo por pagar, o cero si no debe nada', () => {
    const filas = [fila, { ...fila, id: 'p2' }];
    const resultado = filasConPagado(filas, new Map(), new Map([['p2', 800000]]));
    expect(resultado.map((f) => f.porPagarCentavos)).toEqual([0, 800000]);
  });
});

describe('textoDePorPagar', () => {
  it('avisa lo que se le debe, y sin deuda no dice nada', () => {
    expect(textoDePorPagar(800000)).toBe(
      'Tiene $8.000,00 por pagar. Si lo desactivás, sigue en Próximos pagos hasta que lo pagues.',
    );
    expect(textoDePorPagar(0)).toBeNull();
  });
});

describe('vacioDeProveedores', () => {
  const base = { busqueda: null, desactivados: false, pagina: 1 };

  it('con una busqueda dice que no se encontro nada', () => {
    expect(vacioDeProveedores({ ...base, busqueda: 'x' }).titulo).toBe(
      'No se encontraron proveedores',
    );
  });

  it('sin busqueda distingue los activos de los desactivados', () => {
    expect(vacioDeProveedores(base).titulo).toBe('Todavía no hay proveedores');
    expect(vacioDeProveedores({ ...base, desactivados: true }).titulo).toBe(
      'No hay proveedores desactivados',
    );
  });
});

describe('totalesDeProveedores', () => {
  it('suma lo pagado en el mes y lo que se debe, y cuenta a cuántos se les debe', () => {
    const pagado = new Map([
      ['a', 10_000],
      ['b', 5_000],
    ]);
    const porPagar = new Map([
      ['a', 2_000],
      ['c', 0],
    ]);
    expect(totalesDeProveedores(pagado, porPagar)).toEqual({
      pagadoCentavos: 15_000,
      porPagarCentavos: 2_000,
      conDeuda: 1,
    });
  });
});
