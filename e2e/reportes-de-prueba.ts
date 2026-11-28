import {
  fecharProducto,
  sembrarVentaCompleta,
  type VentaCompleta,
} from '../tests/apartados-de-prueba';
import { borrarCierres, sembrarCierre } from '../tests/cierres-de-prueba';
import {
  borrarCategoriasConSusGastos,
  borrarGastos,
  pagarLoDelFijo,
  sembrarCategoriaDeGasto,
  sembrarGasto,
  sembrarPorPagar,
  sembrarRecurrente,
} from '../tests/gastos-de-prueba';
import { sembrarCategoria, sembrarProducto, type CategoriaSembrada } from '../tests/menu-de-prueba';
import { borrarProveedores, sembrarProveedor } from '../tests/proveedores-de-prueba';
import {
  borrarVentas,
  productoParaVender,
  sembrarVentaConPago,
  type ParaVender,
} from '../tests/ventas-de-prueba';

/** Abril de 2018: un periodo que no siembra ningun otro test. */
export const PERIODO_E2E = { desde: '2018-04-01', hasta: '2018-04-30' };
export type SiembraDeReportes = {
  a: ParaVender;
  b: ParaVender;
  sinVender: { nombre: string };
  ventas: string[];
  categorias: { id: string; nombre: string }[];
  categoriasDelMenu: string[];
  proveedor: { id: string; nombre: string };
  fijo: string;
  cierres: string[];
};

const uno = (producto: ParaVender, cantidad = 1, precioCentavos = 150000) => ({
  producto,
  cantidad,
  precioCentavos,
});

// Abril: $5.000 en dos ventas del martes 3. A las 10 en el Mediodía, $3.500 en efectivo de Caja;
// a las 19 en la Noche, $1.500 con débito del admin: $2.000 menos $500 de descuento, con b a $500
// cuando el menú dice $1.000. Una cancelada y una anulada no cuentan. El 15 de marzo hay otra.
const VENTAS = (a: ParaVender, b: ParaVender): VentaCompleta[] => [
  {
    fecha: '2018-04-03',
    cerradaEn: '2018-04-03T13:00:00Z',
    turno: 1,
    renglones: [uno(a, 2), uno(b, 1, 50000)],
  },
  {
    fecha: '2018-04-03',
    cerradaEn: '2018-04-03T22:00:00Z',
    renglones: [uno(a), { ...uno(b, 1, 50000), precioCambiado: true }],
    descuentoCentavos: 50000,
    motivoDescuento: 'Cliente frecuente',
    motivoPrecio: 'Promo',
    pagos: [{ medio: 'debito', centavos: 150000 }],
    cobro: 'admin',
  },
  { fecha: '2018-04-04', renglones: [uno(a, 5)], estado: 'cancelada' },
  {
    fecha: '2018-04-05',
    renglones: [uno(a)],
    anulada: { por: 'admin', motivo: 'Cargada dos veces' },
  },
  { fecha: '2018-03-15', renglones: [uno(a, 1, 250000)] },
];

async function sembrarVentas(a: ParaVender, b: ParaVender) {
  const ids: string[] = [];
  for (const venta of VENTAS(a, b)) ids.push(await sembrarVentaCompleta(venta));
  return ids;
}

// $1.000 al proveedor, $700 sin proveedor y un fijo de $300: $2.000 de gastos.
async function sembrarGastos(proveedorId: string) {
  const categorias = await Promise.all([sembrarCategoriaDeGasto(), sembrarCategoriaDeGasto()]);
  await Promise.all([
    sembrarGasto({
      categoriaId: categorias[0]!.id,
      fecha: '2018-04-03',
      montoCentavos: 100000,
      proveedorId,
    }),
    sembrarGasto({ categoriaId: categorias[1]!.id, fecha: '2018-04-04', montoCentavos: 70000 }),
  ]);
  const fijo = await sembrarRecurrente({ primerVencimiento: '2018-04-20', montoCentavos: 30000 });
  await sembrarPorPagar({
    recurrenteId: fijo.id,
    vencimiento: '2018-04-20',
    montoCentavos: 30000,
    categoriaId: categorias[1]!.id,
  });
  await pagarLoDelFijo(fijo.id, '2018-04-20');
  return { categorias, fijo: fijo.id };
}

/**
 * Once productos que ya estaban en la carta en 2018 y no se venden: lo que no se vendió no lista
 * lo creado después del período, y con más de diez el bloque ofrece «Ver todos».
 */
async function sembrarCarta(menu: CategoriaSembrada) {
  const productos: { id: string; nombre: string }[] = [];
  for (let i = 0; i < 11; i++) productos.push(await sembrarProducto(menu));
  await Promise.all(productos.map((p) => fecharProducto(p.id, '2018-01-01')));
  return productos[0]!;
}

export async function sembrarReportes(): Promise<SiembraDeReportes> {
  const [a, b, proveedor, menu] = await Promise.all([
    productoParaVender(),
    productoParaVender(),
    sembrarProveedor(),
    sembrarCategoria(),
  ]);
  const sinVender = await sembrarCarta(menu);
  const [ventas, gastos, c1, c2] = await Promise.all([
    sembrarVentas(a, b),
    sembrarGastos(proveedor.id),
    sembrarCierre({ fecha: '2018-04-10' }),
    sembrarCierre({ fecha: '2018-04-12' }),
  ]);
  return {
    a,
    b,
    sinVender,
    ventas,
    ...gastos,
    categoriasDelMenu: [a.categoriaId, b.categoriaId, menu.id],
    proveedor,
    cierres: [c1.id, c2.id],
  };
}

export type SiembraDeJulio = {
  categoria: CategoriaSembrada;
  hermano: { id: string; nombre: string };
  ventas: string[];
};

/**
 * Julio de 2018: una categoría con un producto vendido a $500, dos surtidas a $500 cada una
 * ($1.000) y otro producto que no se vendió; y una venta de $1.000 sin productos, como las viejas
 * del Excel de Fudo.
 */
export async function sembrarJulio(): Promise<SiembraDeJulio> {
  const categoria = await sembrarCategoria();
  const [vendido, hermano] = [await sembrarProducto(categoria), await sembrarProducto(categoria)];
  await fecharProducto(hermano.id, '2018-01-01');
  const forma = categoria.presentaciones[0]!;
  const delProducto = {
    productoId: vendido.id,
    presentacionId: forma.id,
    categoriaId: categoria.id,
    texto: `${vendido.nombre} · ${forma.nombre}`,
  };
  const surtida = { surtida: { presentacionId: forma.id, texto: `${categoria.nombre} surtidas` } };
  const ventas = [
    await sembrarVentaCompleta({
      fecha: '2018-07-05',
      renglones: [{ producto: delProducto, cantidad: 1, precioCentavos: 50000 }],
    }),
    await sembrarVentaCompleta({
      fecha: '2018-07-05',
      renglones: [{ producto: surtida, cantidad: 2, precioCentavos: 50000 }],
    }),
    await sembrarVentaConPago({ fecha: '2018-07-06', medio: 'qr', centavos: 100000 }),
  ];
  return { categoria, hermano, ventas };
}

export const borrarJulio = (s: SiembraDeJulio) =>
  borrarVentas(s.ventas, { categoriasDelMenu: [s.categoria.id] });

export async function borrarReportes(s: SiembraDeReportes) {
  await borrarGastos({ recurrentes: [s.fijo] });
  await Promise.all([
    borrarVentas(s.ventas, { categoriasDelMenu: s.categoriasDelMenu }),
    borrarCategoriasConSusGastos(s.categorias.map((c) => c.id)),
    borrarCierres(s.cierres),
  ]);
  await borrarProveedores([s.proveedor.id]);
}
