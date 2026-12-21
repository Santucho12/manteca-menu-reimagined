import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { paquetesDelCatalogo } from '../../src/lib/vender/catalogo';
import { catalogoParaVender } from '../../src/lib/vender/consultas';
import { guardarVentaDelMostrador } from '../../src/lib/vender/escritura';
import { ventaDelTicket } from '../../src/lib/vender/esquemas';
import {
  cambiarCantidad,
  cambiarPrecio,
  claveDe,
  cuentaDeTicket,
  pesarEnElTicket,
  sacarDelTicket,
  sumarAlTicket,
  type ItemDelCatalogo,
  type RenglonDelTicket,
} from '../../src/lib/vender/ticket';
import { renglonesParaEditar } from '../../src/lib/ventas/consultas';
import { editarVenta } from '../../src/lib/ventas/editar';
import { ticketDeLaVenta } from '../../src/lib/ventas/ticketGuardado';
import { sembrarGramos, sembrarUnidades } from '../costos-de-prueba';
import { sembrarCategoria, sembrarProducto, type CategoriaSembrada } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, ventaDe } from '../ventas-de-prueba';
import { cambiarElMenu } from '../ventas-para-editar';

// La pantalla de editar y la base tienen que hacer la misma cuenta (revisión general, puntos 8 y 18,
// pedido 239): si dieran distinto, los pagos no sumarían el total y no se podría guardar.
const ventas: string[] = [];
const categorias: string[] = [];
let facturas: CategoriaSembrada;
let cafes: CategoriaSembrada;
let venta: string;

const forma = (categoria: CategoriaSembrada, i: number) => categoria.presentaciones[i]!.id;

// 14 facturas surtidas (una docena y dos: $22.000), un café ($3.000) y 333 g ($6.660): $31.660.
async function vender(cafe: string): Promise<string> {
  const cafeEn = (i: number) => ({
    productoId: cafe,
    presentacionId: forma(cafes, i),
    cantidad: 1,
  });
  const guardada = await guardarVentaDelMostrador(await clienteComo('caja'), {
    clave: crypto.randomUUID(),
    renglones: [
      {
        surtida: true,
        productoId: `surtidas:${facturas.id}`,
        presentacionId: forma(facturas, 1),
        cantidad: 14,
        precioCentavos: 200_000,
      },
      { ...cafeEn(0), precioCentavos: 300_000 },
      { ...cafeEn(1), precioCentavos: 500_000, gramos: 333 },
    ],
    pagos: [{ medio: 'efectivo', montoCentavos: 3_166_000 }],
  });
  if (!guardada.ok) throw new Error(guardada.mensaje);
  ventas.push(guardada.datos.id);
  return guardada.datos.id;
}

beforeEach(async () => {
  facturas = await sembrarCategoria({
    presentaciones: ['Docena', 'Unidad'],
    compartidos: [1_800_000, 200_000],
  });
  await sembrarUnidades(facturas, 0, 12);
  await sembrarUnidades(facturas, 1, 1);
  await sembrarProducto(facturas, { precios: [null, null] });
  cafes = await sembrarCategoria({
    presentaciones: ['Mediano', 'Por cuarto'],
    compartidos: [300_000, 500_000],
  });
  await sembrarGramos(cafes, 1, 250);
  const cafe = await sembrarProducto(cafes, { precios: [null, null] });
  categorias.push(facturas.id, cafes.id);
  venta = await vender(cafe.id);
  // Desde acá el menú es otro.
  await cambiarElMenu(forma(facturas, 0), 2_400_000);
  await cambiarElMenu(forma(facturas, 1), 250_000);
  await cambiarElMenu(forma(cafes, 0), 400_000);
  await cambiarElMenu(forma(cafes, 1), 900_000);
}, 40_000);

afterAll(() => borrarVentas(ventas, { categoriasDelMenu: categorias }), 40_000);

type Ticket = RenglonDelTicket[];
type Cambio = (ticket: Ticket, hoy: ItemDelCatalogo[]) => Ticket;

const en = (categoria: () => CategoriaSembrada, i: number) => (r: ItemDelCatalogo) =>
  r.presentacionId === forma(categoria(), i);
const SUELTAS = en(() => facturas, 1);
const CAFE = en(() => cafes, 0);
const PESADO = en(() => cafes, 1);
const clave = (ticket: Ticket, cual: (r: ItemDelCatalogo) => boolean) =>
  claveDe(ticket.find(cual)!);

const CASOS: [string, number, Cambio][] = [
  ['sin tocar nada', 3_166_000, (t) => t],
  ['una factura más', 3_966_000, (t) => cambiarCantidad(t, clave(t, SUELTAS), 1)],
  ['sin el café', 2_866_000, (t) => sacarDelTicket(t, clave(t, CAFE))],
  [
    'otra docena, al precio de hoy',
    2_800_000 + 2_400_000 + 966_000,
    (t, hoy) => sumarAlTicket(t, hoy.find(en(() => facturas, 0))!),
  ],
  ['pesado de nuevo', 2_500_000 + 1_000_000, (t) => pesarEnElTicket(t, t.find(PESADO)!, 500)],
  [
    'las facturas con un precio a mano',
    14 * 150_000 + 966_000,
    (t) => cambiarPrecio(t, clave(t, SUELTAS), 150_000),
  ],
];

describe('la cuenta de la pantalla y la de la base', () => {
  it.each(CASOS)('%s, dan lo mismo', async (_nombre, total, cambio) => {
    const cliente = await clienteComo('admin');
    const catalogo = await catalogoParaVender(cliente);
    const guardado = ticketDeLaVenta(await renglonesParaEditar(cliente, venta));
    const hoy = catalogo.flatMap((c) => c.productos.flatMap((p) => p.formas));
    const ticket = cambio(guardado, hoy);
    const cuenta = cuentaDeTicket(ticket, paquetesDelCatalogo(catalogo));
    expect(cuenta.totalCentavos).toBe(total);
    const resultado = await editarVenta(cliente, {
      id: venta,
      motivo: 'Se cobró con débito',
      motivoPrecio: 'Promo',
      ...ventaDelTicket(ticket, [{ medio: 'debito', montoCentavos: total }]),
    });
    expect(resultado).toEqual({ ok: true, datos: { id: venta } });
    const { renglones } = await ventaDe(venta);
    const enOrden = (montos: number[]) => montos.sort((a, b) => a - b);
    expect(enOrden(renglones.map((r) => Number(r.subtotal_centavos)))).toEqual(
      enOrden(cuenta.renglones.map((r) => r.subtotalCentavos)),
    );
  });
});
