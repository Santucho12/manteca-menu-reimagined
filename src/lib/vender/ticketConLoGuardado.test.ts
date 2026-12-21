import { describe, expect, it } from 'vitest';
import { catalogoDeFilas, preciosAlDia } from './catalogo';
import {
  cambiarCantidad,
  cambiarPrecio,
  claveDe,
  cuantasVan,
  cuentaDeTicket,
  pesarEnElTicket,
  sacarDelTicket,
  sumarAlTicket,
  type ItemDelCatalogo,
  type RenglonDelTicket,
} from './ticket';

// Puntos 8 y 18 de la revisión general (pedido 239): la cuenta de una venta que ya estaba guardada.
// La base hace la misma (ventas_cuenta_del_mostrador).
const docenaDeHoy: ItemDelCatalogo = {
  productoId: 'surtidas:facturas',
  presentacionId: 'docena',
  nombre: 'Facturas surtidas',
  presentacion: 'Docena',
  precioCentavos: 2_400_000,
  categoriaId: 'facturas',
  unidades: 12,
  compartido: true,
  surtida: true,
};
const unidadDeHoy: ItemDelCatalogo = {
  ...docenaDeHoy,
  presentacionId: 'unidad',
  presentacion: 'Unidad',
  precioCentavos: 250_000,
  unidades: 1,
};
// Hoy, la docena sale $24.000 y la unidad $2.500.
const PAQUETES = {
  facturas: [
    { unidades: 12, precioCentavos: 2_400_000 },
    { unidades: 1, precioCentavos: 250_000 },
  ],
};

const guardado = (
  item: ItemDelCatalogo,
  id: string,
  cantidad: number,
  subtotalCentavos: number,
  deLaCategoria = 1,
): RenglonDelTicket => ({
  ...item,
  cantidad,
  guardado: { id, cantidad, subtotalCentavos, deLaCategoria },
});

// Se cobraron 14 sueltas a $2.000, en una docena de $18.000 y dos: $22.000.
const catorce = guardado({ ...unidadDeHoy, precioCentavos: 200_000 }, 'r1', 14, 2_200_000);

describe('la cuenta de lo que ya estaba', () => {
  it('sin tocarlo, sale lo que salía aunque hoy sea otro precio', () => {
    const cuenta = cuentaDeTicket([catorce], PAQUETES);
    expect(cuenta.totalCentavos).toBe(2_200_000);
    expect(cuenta.variadas).toEqual([]);
  });

  it('con otra cantidad, su precio de antes o los paquetes de hoy, lo que salga menos', () => {
    const quince = cambiarCantidad([catorce], claveDe(catorce), 1);
    // 15 a $2.000 son $30.000; la docena de hoy y tres de $2.500, $31.500.
    expect(cuentaDeTicket(quince, PAQUETES).totalCentavos).toBe(3_000_000);
    const conOferta = {
      facturas: [{ unidades: 12, precioCentavos: 1_500_000 }, PAQUETES.facturas[1]!],
    };
    expect(cuentaDeTicket(quince, conOferta).totalCentavos).toBe(1_500_000 + 3 * 250_000);
  });

  it('al sumar o sacar algo de esa categoría, se rehace', () => {
    const conOtraDocena = sumarAlTicket([catorce], docenaDeHoy);
    expect(cuentaDeTicket(conOtraDocena, PAQUETES).totalCentavos).toBe(14 * 200_000 + 2_400_000);
    const siete = (id: string) =>
      guardado({ ...unidadDeHoy, precioCentavos: 200_000 }, id, 7, 1_100_000, 2);
    const dos = [siete('r1'), siete('r2')];
    expect(cuentaDeTicket(dos, PAQUETES).totalCentavos).toBe(2_200_000);
    expect(cuentaDeTicket(sacarDelTicket(dos, 'r2'), PAQUETES).totalCentavos).toBe(1_400_000);
  });

  it('con un precio a mano nuevo, se rehace', () => {
    const aMano = cambiarPrecio([catorce], claveDe(catorce), 100_000);
    expect(cuentaDeTicket(aMano, PAQUETES).totalCentavos).toBe(1_400_000);
  });
});

describe('los renglones que ya estaban', () => {
  it('sumar uno más de lo mismo va a ese renglón, con su precio', () => {
    expect(sumarAlTicket([catorce], unidadDeHoy)).toMatchObject([
      { cantidad: 15, precioCentavos: 200_000 },
    ]);
  });

  it('sacarlo y volver a sumarlo lo cobra al precio de hoy', () => {
    const vacio = sacarDelTicket([catorce], claveDe(catorce));
    expect(sumarAlTicket(vacio, unidadDeHoy)).toEqual([{ ...unidadDeHoy, cantidad: 1 }]);
  });

  it('dos renglones de lo mismo se cambian por separado, y en el catálogo se ven sumados', () => {
    const otro = guardado({ ...unidadDeHoy, precioCentavos: 200_000 }, 'r2', 3, 600_000, 2);
    const ticket = cambiarCantidad([catorce, otro], 'r2', 1);
    expect(ticket.map((r) => r.cantidad)).toEqual([14, 4]);
    expect(cuantasVan(ticket, unidadDeHoy)).toBe(18);
    expect(cuantasVan(ticket, docenaDeHoy)).toBe(0);
  });

  it('volver a pesar uno cambia ese y no el otro del mismo producto', () => {
    const palitos = {
      ...unidadDeHoy,
      productoId: 'palitos',
      surtida: undefined,
      gramosDeLaForma: 250,
    };
    const pesado = (id: string, gramos: number): RenglonDelTicket => ({
      ...palitos,
      cantidad: 1,
      gramos,
      guardado: { id, cantidad: 1, gramos, subtotalCentavos: 1, deLaCategoria: 2 },
    });
    const ticket = [pesado('r1', 300), pesado('r2', 500)];
    expect(pesarEnElTicket(ticket, ticket[1]!, 700).map((r) => r.gramos)).toEqual([300, 700]);
    expect(pesarEnElTicket(ticket, palitos, 700).map((r) => r.gramos)).toEqual([700, 500]);
  });

  it('el menú de hoy no les cambia el precio ni los saca', () => {
    const catalogo = catalogoDeFilas([]);
    expect(preciosAlDia([catorce, { ...docenaDeHoy, cantidad: 1 }], catalogo)).toEqual([catorce]);
  });
});
