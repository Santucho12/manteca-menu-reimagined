import { describe, expect, it } from 'vitest';
import { claveDe } from '../vender/ticket';
import { ticketDeLaVenta, tiposParaEditar, type RenglonParaEditar } from './ticketGuardado';

// Puntos 8 y 18 de la revisión general (Santiago, 2026-12-21, pedido 239): al editar, la cuenta se
// arma con lo que la venta tenía guardado y no con el menú de hoy.
const medialunas: RenglonParaEditar = {
  renglon_id: 'r1',
  producto_id: 'medialuna',
  presentacion_id: 'docena',
  categoria_id: 'facturas',
  descripcion: 'Medialuna · Docena',
  cantidad: 2,
  gramos: null,
  precio_centavos: 1_800_000,
  especial_centavos: null,
  subtotal_centavos: 3_600_000,
  surtida: false,
  compartido: true,
  unidades: 12,
  gramos_de_la_forma: null,
};

describe('ticketDeLaVenta', () => {
  it('cada renglón vuelve con el nombre, la forma y el precio con que se cobró', () => {
    expect(ticketDeLaVenta([medialunas])).toEqual([
      {
        productoId: 'medialuna',
        presentacionId: 'docena',
        categoriaId: 'facturas',
        nombre: 'Medialuna',
        presentacion: 'Docena',
        precioCentavos: 1_800_000,
        unidades: 12,
        gramosDeLaForma: null,
        compartido: true,
        cantidad: 2,
        guardado: { id: 'r1', cantidad: 2, subtotalCentavos: 3_600_000, deLaCategoria: 1 },
      },
    ]);
  });

  it('lo pesado vuelve con sus gramos, que no quedan en el nombre', () => {
    const palitos = {
      ...medialunas,
      descripcion: 'Palitos · Por cuarto (300 g)',
      cantidad: 1.2,
      gramos: 300,
      unidades: null,
      gramos_de_la_forma: 250,
    };
    expect(ticketDeLaVenta([palitos])).toMatchObject([
      {
        nombre: 'Palitos',
        presentacion: 'Por cuarto',
        cantidad: 1,
        gramos: 300,
        gramosDeLaForma: 250,
        guardado: { cantidad: 1, gramos: 300 },
      },
    ]);
  });

  it('lo surtido vuelve a la tarjeta surtida de su categoría', () => {
    const surtidas = {
      ...medialunas,
      producto_id: null,
      surtida: true,
      descripcion: 'Facturas surtidas · Docena',
    };
    expect(ticketDeLaVenta([surtidas])).toMatchObject([
      { productoId: 'surtidas:facturas', surtida: true, nombre: 'Facturas surtidas' },
    ]);
  });

  it('el precio a mano vuelve como tal, y al lado el que valía sin él', () => {
    const conPromo = { ...medialunas, especial_centavos: 1_500_000, subtotal_centavos: 3_000_000 };
    expect(ticketDeLaVenta([conPromo])).toMatchObject([
      {
        precioCentavos: 1_800_000,
        precioEspecial: 1_500_000,
        guardado: { precioEspecial: 1_500_000 },
      },
    ]);
  });

  it('dos renglones del mismo producto son dos, y cada uno sabe cuántos eran en su categoría', () => {
    const ticket = ticketDeLaVenta([medialunas, { ...medialunas, renglon_id: 'r2', cantidad: 1 }]);
    expect(new Set(ticket.map(claveDe)).size).toBe(2);
    expect(ticket.map((r) => r.guardado?.deLaCategoria)).toEqual([2, 2]);
  });
});

describe('tiposParaEditar', () => {
  const local = { id: 'local', nombre: 'Local', deSistema: true, seControla: false };

  it('con el tipo activo, la lista queda igual', () => {
    expect(tiposParaEditar([local], { id: 'local', nombre: 'Local' })).toEqual([local]);
    expect(tiposParaEditar([local], null)).toEqual([local]);
  });

  it('un tipo desactivado sale en la venta que lo tenía, y dice que lo está', () => {
    expect(tiposParaEditar([local], { id: 'rappi', nombre: 'Rappi' })).toEqual([
      local,
      { id: 'rappi', nombre: 'Rappi (desactivado)', deSistema: false, seControla: false },
    ]);
  });
});
