import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { borrarCierres, diaLibre, sembrarCierre } from '../cierres-de-prueba';
import { clienteSecretoDePruebas } from '../clientes';
import { idDeCuentaDePrueba } from '../consultas-de-prueba';
import { idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';
import {
  canalesDeVenta,
  ediciones,
  listarVentas,
  opcionesParaVender,
  ventaPorId,
  ventasDelTurno,
} from '../../src/lib/ventas/consultas';
import {
  anularVenta,
  cambiarEstadoDeCanal,
  crearCanal,
  editarCanal,
  guardarVenta,
  MENSAJES_DE_VENTAS,
} from '../../src/lib/ventas/escritura';
import type { DatosDeVenta } from '../../src/lib/ventas/esquemas';
import type { FiltrosDeVentas } from '../../src/lib/ventas/pantalla';
import {
  borrarVentas,
  idDeCanal,
  productoParaVender,
  sembrarVenta,
  ventaDe,
  type ParaVender,
} from '../ventas-de-prueba';

const HOY = diaEnArgentina(new Date());
const ventas: string[] = [];
const canales: string[] = [];
const categoriasDelMenu: string[] = [];
let producto: ParaVender;
let encargo: string;

beforeAll(async () => {
  producto = await productoParaVender();
  categoriasDelMenu.push(producto.categoriaId);
  encargo = await idDeCanal('Mayorista');
});

afterAll(() => borrarVentas(ventas, { canales, categoriasDelMenu }));

const datos = (fecha: string, cambios: Partial<DatosDeVenta> = {}): DatosDeVenta => ({
  clave: crypto.randomUUID(),
  fecha,
  canalId: encargo,
  medio: 'transferencia',
  comentario: 'Encargo de la escuela',
  enLaCaja: false,
  turno: '2',
  renglones: [
    {
      opcion: `${producto.productoId}|${producto.presentacionId}`,
      cantidad: '2',
      precio: '1.500',
    },
  ],
  ...cambios,
});

async function guardar(fecha: string, cambios: Partial<DatosDeVenta> = {}) {
  const resultado = await guardarVenta(await clienteComo('admin'), datos(fecha, cambios));
  if (!resultado.ok) throw new Error(resultado.mensaje);
  ventas.push(resultado.datos.id);
  return resultado.datos.id;
}

const filtros = (fecha: string, cambios: Partial<FiltrosDeVentas> = {}): FiltrosDeVentas => ({
  desde: fecha,
  hasta: fecha,
  origen: null,
  medio: null,
  tipo: null,
  estado: null,
  pagina: 1,
  ...cambios,
});

describe('guardar y leer una venta a mano', () => {
  it('la guarda y la lee con sus renglones, su pago y su canal', async () => {
    const id = await guardar(HOY);
    expect(await ventaPorId(await clienteComo('admin'), id)).toMatchObject({
      origen: 'manual',
      total_centavos: 300000,
      canal: 'Mayorista',
      comentario: 'Encargo de la escuela',
      renglones: [expect.objectContaining({ cantidad: 2, subtotal_centavos: 300000 })],
      pagos: [{ medio: 'transferencia', monto_centavos: 300000 }],
    });
  });

  it('explica el dia futuro y el canal que no esta', async () => {
    const admin = await clienteComo('admin');
    const futuro = '2099-01-01';
    expect(await guardarVenta(admin, datos(futuro))).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_VENTAS.diaFuturo,
    });
    const caja = await guardarVenta(await clienteComo('caja'), datos(HOY));
    expect(caja).toEqual({ ok: false, mensaje: MENSAJES_DE_VENTAS.sinPermiso });
  });

  // Pedido 240: la ficha de un cierre decía «sin cerrar todavía» de sus propias ventas.
  it('las ventas del turno traen su cierre', async () => {
    const fecha = diaLibre();
    const id = await guardar(fecha);
    const cierre = await sembrarCierre({ fecha, turno: 2 });
    try {
      const [venta] = await ventasDelTurno(await clienteComo('caja'), fecha, 2);
      expect(venta).toMatchObject({ id, cierre_id: cierre.id });
    } finally {
      await borrarCierres([cierre.id]);
    }
  });

  // Pedido 240: Auditoría es del encargado y el admin, pero la ficha la mira también la caja.
  it.each(['caja', 'encargado'] as const)(
    '%s ve quién la cargó, su turno y sus ediciones',
    async (rol) => {
      const id = await guardar(diaLibre());
      const { error } = await clienteSecretoDePruebas()
        .from('auditoria')
        .insert({
          local_id: (await idDelLocalPrincipal(clienteSecretoDePruebas())) as string,
          usuario_id: await idDeCuentaDePrueba('admin'),
          tabla: 'ventas',
          registro_id: id,
          accion: 'cambio',
          antes: { total_centavos: 300000 },
          despues: { total_centavos: 200000 },
          motivo: 'Era uno solo',
        });
      expect(error).toBeNull();
      const cliente = await clienteComo(rol);
      expect(await ventaPorId(cliente, id)).toMatchObject({
        cargada_por: 'Prueba Admin',
        fecha_creacion: expect.any(String),
        turno: 2,
      });
      expect(await ediciones(cliente, id)).toEqual([
        expect.objectContaining({ persona: 'Prueba Admin', motivo: 'Era uno solo' }),
      ]);
    },
  );

  it('las ediciones no las lee un invitado ni otro local', async () => {
    const id = await guardar(diaLibre());
    const invitado = await clienteComo('invitado');
    expect((await invitado.rpc('ventas_ediciones', { la_venta: id })).error?.code).toBe('42501');
    const ajeno = await clienteComo('adminOtroLocal');
    expect((await ajeno.rpc('ventas_ediciones', { la_venta: id })).data).toEqual([]);
  });

  it('un id que no sirve no es una venta', async () => {
    expect(await ventaPorId(await clienteComo('admin'), 'abc')).toBeNull();
  });
});

describe('lista y totales', () => {
  it('filtra por dia, medio y estado, y el total no cuenta lo anulado', async () => {
    const dia = diaLibre();
    const efectivo = await guardar(dia, { medio: 'efectivo' });
    await guardar(dia, { medio: 'qr' });
    const anulada = await guardar(dia, { medio: 'qr' });
    const admin = await clienteComo('admin');
    expect((await anularVenta(admin, anulada, 'Duplicada')).ok).toBe(true);
    const todo = await listarVentas(admin, filtros(dia));
    expect(todo.filas).toHaveLength(3);
    expect(todo.totales).toMatchObject({
      cobradoCentavos: 600000,
      cobradas: 2,
      anuladoCentavos: 300000,
      anuladas: 1,
    });
    const conQr = await listarVentas(admin, filtros(dia, { medio: 'qr' }));
    expect(conQr.totales.cobradoCentavos).toBe(300000);
    const anuladas = await listarVentas(admin, filtros(dia, { estado: 'anulada' }));
    expect(anuladas.filas.map((f) => f.id)).toEqual([anulada]);
    const cerradas = await listarVentas(admin, filtros(dia, { estado: 'cerrada' }));
    expect(cerradas.filas.map((f) => f.id)).toContain(efectivo);
    expect(cerradas.filas.map((f) => f.id)).not.toContain(anulada);
  });

  it('al filtrar por un medio, una venta con dos sigue mostrando los dos (pedido 239)', async () => {
    const dia = diaLibre();
    const id = await guardar(dia, { medio: 'qr' });
    const { error } = await clienteSecretoDePruebas()
      .from('pagos_de_venta')
      .insert({
        venta_id: id,
        local_id: String((await ventaDe(id)).local_id),
        medio: 'debito',
        monto_centavos: 100,
      });
    expect(error).toBeNull();
    const { filas } = await listarVentas(await clienteComo('admin'), filtros(dia, { medio: 'qr' }));
    expect(filas.map((f) => [...f.medios].sort())).toEqual([['debito', 'qr']]);
  });

  it('una venta de Fudo no se anula y se explica', async () => {
    const deFudo = await sembrarVenta({ origen: 'fudo' });
    ventas.push(deFudo.id);
    expect(await anularVenta(await clienteComo('admin'), deFudo.id, 'x')).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_VENTAS.deFudo,
    });
  });

  it('una venta de otro local no está disponible para anular', async () => {
    const ajena = await sembrarVenta({ otroLocal: true });
    ventas.push(ajena.id);
    expect(await anularVenta(await clienteComo('admin'), ajena.id, 'x')).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_VENTAS.noDisponible,
    });
  });

  it('las ventas de un día van de la última a la primera por su hora de cobro', async () => {
    const dia = diaLibre();
    // La de la noche se carga primero: ordenar por cuándo se cargó daría el orden al revés.
    const noche = await sembrarVenta({ fecha: dia, cerradaEn: `${dia}T23:30:00Z` });
    const manana = await sembrarVenta({ fecha: dia, cerradaEn: `${dia}T13:00:00Z` });
    ventas.push(noche.id, manana.id);
    const { filas } = await listarVentas(await clienteComo('admin'), filtros(dia));
    expect(filas.map((f) => f.id)).toEqual([noche.id, manana.id]);
  });

  // Caja ve todo lo vendido, con sus totales: ya no cuenta la caja a ciegas (pedido 231).
  it('caja ve las ventas de cualquier día igual que el admin', async () => {
    const dia = diaLibre();
    const id = await guardar(dia);
    const visto = await listarVentas(await clienteComo('caja'), filtros(dia));
    expect(visto.filas).toEqual([
      expect.objectContaining({ id, canal: 'Mayorista', cargada_por: 'Prueba Admin' }),
    ]);
    expect(visto.totales).toMatchObject({ cobradas: 1, cobradoCentavos: 300000 });
    expect(visto).toEqual(await listarVentas(await clienteComo('admin'), filtros(dia)));
  });
});

describe('opciones y canales', () => {
  it('ofrece el producto con su presentacion y su precio', async () => {
    const opciones = await opcionesParaVender(await clienteComo('admin'));
    const opcion = opciones.find(
      (o) => o.valor === `${producto.productoId}|${producto.presentacionId}`,
    );
    expect(opcion?.precioCentavos).toBe(100000);
  });

  it('suma, renombra y desactiva un canal, y no repite un nombre', async () => {
    const admin = await clienteComo('admin');
    expect(await crearCanal(admin, { nombre: 'cheaf' })).toEqual({
      ok: false,
      mensaje: MENSAJES_DE_VENTAS.canalRepetido,
    });
    const nombre = `Feria ${Date.now()}`;
    const creado = await crearCanal(admin, { nombre });
    if (!creado.ok) throw new Error(creado.mensaje);
    canales.push(creado.datos.id);
    expect((await editarCanal(admin, creado.datos.id, { nombre: `${nombre} b` })).ok).toBe(true);
    expect((await cambiarEstadoDeCanal(admin, creado.datos.id, false)).ok).toBe(true);
    const fila = (await canalesDeVenta(admin)).find((c) => c.id === creado.datos.id);
    expect(fila).toMatchObject({ nombre: `${nombre} b`, activo: false });
  });
});
