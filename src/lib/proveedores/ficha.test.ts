import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Pendiente } from '../gastos/porPagar';
import { deudasDelProveedor, textoDePedidosPendientes } from './ficha';

const HOY = '2026-11-26';

const pendiente = (id: string, vencimiento: string): Pendiente => ({
  id,
  vencimiento,
  descripcion: `Factura ${id}`,
  monto_centavos: 100_000,
  medio_de_pago: null,
  recurrente_id: null,
  categoria: 'Mercadería',
  proveedor: 'Molino',
  frecuencia: null,
});

// Arreglos de Proveedores (Santiago, 2026-11-26, pedido 124).
describe('lo que le debes a un proveedor', () => {
  const pendientes = [
    pendiente('lejos', '2027-03-01'),
    pendiente('ajeno', '2026-11-20'),
    pendiente('vencida', '2026-11-20'),
    pendiente('pronto', '2026-12-01'),
  ];
  const suyas = new Set(['lejos', 'vencida', 'pronto']);

  it('solo lo suyo, lo que vence antes primero', () => {
    const deudas = deudasDelProveedor(pendientes, suyas, HOY);
    expect(deudas.map((d) => d.clave)).toEqual(['vencida', 'pronto', 'lejos']);
    expect(deudas[0]).toMatchObject({
      nombre: 'Factura vencida',
      montoCentavos: 100_000,
      vence: 'Venció el 20/11/2026',
      vencida: true,
      enlace: '/admin/gastos?pagar=vencida',
    });
  });

  // Pedido 233: la nota de crédito de una compra no paga esa misma compra.
  it('cada una dice cuánto saldo a favor se le puede usar', () => {
    const conSaldo = [{ ...pendiente('vencida', '2026-11-20'), saldo_a_favor: 30_000 }];
    const [deuda] = deudasDelProveedor(conSaldo, suyas, HOY);
    expect(deuda!.saldoUsableCentavos).toBe(30_000);
    expect(deudasDelProveedor(pendientes, suyas, HOY)[0]!.saldoUsableCentavos).toBe(0);
  });

  // Pedido 241: «Pagarla» no abría nada si vencía a más de 30 días.
  it('todo lleva a Gastos con su pago abierto, tambien lo de mas de 30 dias', () => {
    const [, pronto, lejos] = deudasDelProveedor(pendientes, suyas, HOY);
    expect(pronto).toMatchObject({ vence: 'Vence el 01/12/2026', vencida: false });
    expect(pronto!.enlace).toBe('/admin/gastos?pagar=pronto');
    expect(lejos!.enlace).toBe('/admin/gastos?pagar=lejos');
  });
});

describe('aviso de pedidos sin recibir al desactivar', () => {
  it('lo dice antes, en singular o plural', () => {
    expect(textoDePedidosPendientes(1)).toBe(
      'Tiene 1 pedido sin recibir. Si lo desactivás, no lo vas a poder recibir salvo que lo reactives.',
    );
    expect(textoDePedidosPendientes(2)).toBe(
      'Tiene 2 pedidos sin recibir. Si lo desactivás, no los vas a poder recibir salvo que los reactives.',
    );
    expect(textoDePedidosPendientes(0)).toBeNull();
  });
});

const PANEL = 'src/app/admin/(panel)/proveedores';
const leer = (ruta: string) => readFileSync(`${PANEL}/${ruta}`, 'utf8');

describe('las pantallas del proveedor', () => {
  it('Lo pagado va de a 25 con paginado y cuenta lo no anulado', () => {
    const ficha = leer('[id]/LoPagado.tsx');
    expect(ficha).toContain('<Paginado');
    expect(leer('[id]/page.tsx')).toContain('cuantosPagadosDelAnio(');
  });

  it('la ficha lista lo que se le debe y avisa los pedidos antes de desactivar', () => {
    const ficha = leer('[id]/page.tsx');
    expect(ficha).toContain('<LoQueLeDebes');
    expect(ficha).toContain('textoDePedidosPendientes(');
  });

  it('desactivado no ofrece una compra nueva ni sumar', () => {
    expect(leer('[id]/page.tsx')).toMatch(
      /proveedor\.activo \? \(\s*<BotonEnlace[^>]*compras\/nueva/,
    );
    expect(leer('[id]/LoQueLeCompras.tsx')).toContain('puedeSumar');
    expect(leer('[id]/lo-que-le-compras/nuevo/page.tsx')).toContain('!proveedor.activo');
  });

  // Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199): pedirle es cargar una
  // compra, y sus compras se ven en Compras.
  it('pedirle lleva a Compras, con él elegido', () => {
    const ficha = leer('[id]/page.tsx');
    expect(ficha).toContain('/admin/compras/nueva?proveedor=');
    // Santiago, 2026-11-30: sin «Ver sus compras»; la lista se filtra en Compras.
    expect(ficha).not.toContain('Ver sus compras');
    expect(ficha).not.toContain('PedidosSinRecibir');
    expect(leer('[id]/pedido/page.tsx')).toContain('redirect(');
  });
});
