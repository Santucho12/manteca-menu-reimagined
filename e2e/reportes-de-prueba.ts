import { sembrarVentaCompleta, type VentaCompleta } from '../tests/apartados-de-prueba';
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
import { sembrarCategoria, sembrarProducto } from '../tests/menu-de-prueba';
import { borrarProveedores, sembrarProveedor } from '../tests/proveedores-de-prueba';
import { borrarVentas, productoParaVender, type ParaVender } from '../tests/ventas-de-prueba';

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

export async function sembrarReportes(): Promise<SiembraDeReportes> {
  const [a, b, proveedor, menu] = await Promise.all([
    productoParaVender(),
    productoParaVender(),
    sembrarProveedor(),
    sembrarCategoria(),
  ]);
  const sinVender = await sembrarProducto(menu);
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

export async function borrarReportes(s: SiembraDeReportes) {
  await borrarGastos({ recurrentes: [s.fijo] });
  await Promise.all([
    borrarVentas(s.ventas, { categoriasDelMenu: s.categoriasDelMenu }),
    borrarCategoriasConSusGastos(s.categorias.map((c) => c.id)),
    borrarCierres(s.cierres),
  ]);
  await borrarProveedores([s.proveedor.id]);
}
