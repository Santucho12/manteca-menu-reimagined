import { afterAll, describe, expect, it } from 'vitest';
import { datosDeAvisos, datosDelInicio, pagosDelInicio } from '../../src/lib/inicio/consultas';
import {
  borrarCierres,
  borrarDiasSinAbrir,
  diaLibre,
  diaSiguiente,
  sembrarCierre,
  sembrarCierreConSalidas,
  sembrarDiaSinAbrir,
} from '../cierres-de-prueba';
import {
  borrarGastos,
  generarDelFijo,
  sembrarGasto,
  sembrarPorPagar,
  sembrarRecurrente,
} from '../gastos-de-prueba';
import { sembrarVentaConRenglones } from '../reportes-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, productoParaVender, sembrarVentaConPago } from '../ventas-de-prueba';

const cierres: string[] = [];
const gastos: string[] = [];
const ventas: string[] = [];
const porPagar: string[] = [];
const recurrentes: string[] = [];
const diasSinAbrir: string[] = [];
const sumarUnDia = (fecha: string) => diaSiguiente(fecha);

afterAll(async () => {
  await borrarGastos({ gastos, porPagar, recurrentes });
  await borrarCierres(cierres);
  await borrarVentas(ventas);
  await borrarDiasSinAbrir(diasSinAbrir);
}, 30_000);

async function avisos(hoy = '2099-01-01') {
  return datosDeAvisos(await clienteComo('admin'), hoy);
}

describe('avisos del inicio', () => {
  it('cuenta los cierres con diferencia de la ultima semana, no los que cierran', async () => {
    const fecha = diaLibre();
    const hoy = diaSiguiente(fecha);
    const antes = (await avisos(sumarUnDia(hoy))).conDiferencia.cantidad;
    // Sin ventas, el cierre sembrado (fondo $10.000 y $20.000 en efectivo) tiene diferencia.
    const con = await sembrarCierre({ fecha });
    const cierra = await sembrarCierre({ fecha: sumarUnDia(hoy) });
    cierres.push(con.id, cierra.id);
    ventas.push(
      await sembrarVentaConPago({ fecha: sumarUnDia(hoy), medio: 'efectivo', centavos: 1000000 }),
    );
    const despues = (await avisos(sumarUnDia(hoy))).conDiferencia;
    expect(despues.cantidad).toBe(antes + 1);
    expect(despues.desde! <= fecha).toBe(true);
  });

  it('un cierre de un dia sin ventas ya no espera: cuenta como con diferencia', async () => {
    // Las ventas se cargan al cobrar (pedido 89): sin ventas, lo esperado es lo de la caja.
    const fecha = '2099-05-20';
    const antes = (await avisos(diaSiguiente(fecha))).conDiferencia.cantidad;
    cierres.push((await sembrarCierre({ fecha })).id);
    const despues = (await avisos(diaSiguiente(fecha))).conDiferencia.cantidad;
    expect(despues).toBe(antes + 1);
  });

  it('cuenta los gastos sin clasificar, no los anulados', async () => {
    const antes = (await avisos()).sinClasificar.cantidad;
    const fecha = diaLibre();
    cierres.push(await sembrarCierreConSalidas(fecha));
    gastos.push((await sembrarGasto({ categoria: 'Sin clasificar', fecha, anulado: true })).id);
    const despues = (await avisos()).sinClasificar;
    expect(despues.cantidad).toBe(antes + 1);
    expect(despues.categoriaId).toMatch(/^[0-9a-f-]{36}$/);
    expect(despues.desde! <= fecha).toBe(true);
  });

  async function ventaDeLaCaja(fecha: string, turno: 1 | 2) {
    ventas.push(await sembrarVentaConPago({ fecha, turno, medio: 'qr', centavos: 1000 }));
  }

  // Otros días sembrados pueden caer en los 60 que se miran: se mira solo el de esta prueba.
  async function sinCierreDel(fecha: string, hoy: string) {
    const { sinCierre } = await avisos(hoy);
    return (sinCierre?.turnos ?? []).filter((t) => t.fecha === fecha).map((t) => t.turno);
  }

  it('avisa los turnos con ventas y sin cierre, y no los que tienen cierre', async () => {
    const fecha = diaLibre();
    await ventaDeLaCaja(fecha, 1);
    await ventaDeLaCaja(fecha, 2);
    cierres.push((await sembrarCierre({ fecha, turno: 2 })).id);
    expect(await sinCierreDel(fecha, diaSiguiente(fecha))).toEqual([1]);
    // Pedido 243: a los días sigue avisando, hasta que se carga.
    expect(await sinCierreDel(fecha, diaSiguiente(fecha, 10))).toEqual([1]);
    cierres.push((await sembrarCierre({ fecha, turno: 1 })).id);
    expect(await sinCierreDel(fecha, diaSiguiente(fecha))).toEqual([]);
  });

  it('un día sin ventas no se avisa: el local no abrió', async () => {
    const fecha = diaLibre();
    expect(await sinCierreDel(fecha, diaSiguiente(fecha))).toEqual([]);
  });

  it('si ayer esta marcado como que el local no abrio, no avisa', async () => {
    const fecha = diaLibre();
    const ayer = diaSiguiente(fecha);
    await ventaDeLaCaja(ayer, 2);
    await sembrarDiaSinAbrir({ fecha: ayer });
    diasSinAbrir.push(ayer);
    expect(await sinCierreDel(ayer, diaSiguiente(fecha, 2))).toEqual([]);
  });
});

describe('pagos del inicio', () => {
  const HOY = '2099-03-10';

  it('cuenta lo vencido y lo que vence esta semana de lo anotado a mano', async () => {
    const admin = await clienteComo('admin');
    const antes = await pagosDelInicio(admin, HOY);
    porPagar.push((await sembrarPorPagar({ vencimiento: '2099-03-01' })).id);
    porPagar.push((await sembrarPorPagar({ vencimiento: '2099-03-12' })).id);
    const despues = await pagosDelInicio(admin, HOY);
    expect(despues.vencidos).toBe(antes.vencidos + 1);
    expect(despues.estaSemana).toBe(antes.estaSemana + 1);
  });

  it('un fijo con su por pagar ya generado no se cuenta dos veces', async () => {
    const admin = await clienteComo('admin');
    const antes = await pagosDelInicio(admin, HOY);
    const fijo = await sembrarRecurrente({ primerVencimiento: '2099-03-12' });
    recurrentes.push(fijo.id);
    await generarDelFijo(fijo.id, '2099-03-12');
    const despues = await pagosDelInicio(admin, HOY);
    expect(despues.estaSemana).toBe(antes.estaSemana + 1);
  });
});

describe('datos del inicio', () => {
  it('trae los numeros del mes y el producto que mas vendio', async () => {
    const producto = await productoParaVender();
    const venta = await sembrarVentaConRenglones({
      fecha: '2017-06-10',
      renglones: [{ producto, cantidad: 2, precioCentavos: 100000 }],
    });
    try {
      const datos = await datosDelInicio(await clienteComo('admin'), '2017-06-20');
      expect(datos.actual.resultado.ventasCentavos).toBe(200000);
      expect(datos.masVendidos[0]?.clave).toBe(producto.productoId);
      expect(datos.meses.at(-1)?.mes).toBe('2017-06');
    } finally {
      await borrarVentas([venta], { categoriasDelMenu: [producto.categoriaId] });
    }
  });

  // Desde el pedido 98 las ventas se cargan al cobrar: ayer sin ventas es que no abrió.
  it('avisa qué turno de ayer falta, y no avisa si ayer no vendió', async () => {
    const fecha = diaLibre();
    const admin = await clienteComo('admin');
    const sinVentas = await datosDelInicio(admin, diaSiguiente(fecha));
    expect(sinVentas.avisos.some((a) => a.texto.startsWith('Ayer quedó sin cargar'))).toBe(false);
    ventas.push(await sembrarVentaConPago({ fecha, turno: 2, medio: 'qr', centavos: 1000 }));
    const conVentas = await datosDelInicio(admin, diaSiguiente(fecha));
    expect(conVentas.avisos.map((a) => a.texto)).toContain(
      'Ayer quedó sin cargar el cierre de la noche.',
    );
  });
});
