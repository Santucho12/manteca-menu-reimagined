// Santiago, 2026-11-30 (pedido 185): lo por pagar se puede editar. De un fijo, solo el monto, la
// descripción y el medio de ese pago; de una compra, no cambia lo que sale de lo que vino.
import { afterAll, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import type { RolDePrueba } from '../cuentas';
import {
  borrarGastos,
  idDeCategoria,
  pagarComoAdmin,
  sembrarPorPagar,
  sembrarRecurrente,
} from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

const porPagar: string[] = [];
const recurrentes: string[] = [];
const gastos: string[] = [];
afterAll(() => borrarGastos({ gastos, porPagar, recurrentes }));

async function sembrar(semilla: Parameters<typeof sembrarPorPagar>[0] = {}) {
  const fila = await sembrarPorPagar(semilla);
  porPagar.push(fila.id);
  return fila.id;
}

async function delFijo() {
  const fijo = await sembrarRecurrente({ primerVencimiento: '2099-05-10', activo: false });
  recurrentes.push(fijo.id);
  return sembrar({ recurrenteId: fijo.id });
}

async function filaDe(id: string) {
  const { data } = await clienteSecretoDePruebas()
    .from('gastos_por_pagar')
    .select('vencimiento, categoria_id, monto_centavos, descripcion, medio_de_pago')
    .eq('id', id)
    .single();
  return data!;
}

type Cambios = {
  vencimiento?: string;
  categoria_id?: string;
  monto_centavos?: number;
  descripcion?: string;
  medio_de_pago?: 'efectivo' | 'efectivo_caja';
};

async function cambiar(id: string, cambios: Cambios, rol: RolDePrueba = 'admin') {
  const cliente = await clienteComo(rol);
  return cliente.from('gastos_por_pagar').update(cambios).eq('id', id).select('id');
}

describe('editar algo por pagar de única vez', () => {
  it('el admin cambia fecha, monto, descripción, categoría y medio', async () => {
    const id = await sembrar();
    const cambios = {
      vencimiento: '2099-07-01',
      categoria_id: await idDeCategoria('Otros'),
      monto_centavos: 912300,
      descripcion: 'Cambiado',
      medio_de_pago: 'efectivo' as const,
    };
    const { error } = await cambiar(id, cambios);
    expect(error).toBeNull();
    expect(await filaDe(id)).toEqual(cambios);
  });

  it('queda en la auditoría con el valor anterior y el nuevo', async () => {
    const id = await sembrar();
    await cambiar(id, { monto_centavos: 100 });
    const { data } = await clienteSecretoDePruebas()
      .from('auditoria')
      .select('*')
      .eq('registro_id', id);
    const texto = JSON.stringify(data);
    expect(texto).toContain('800000');
    expect(texto).toContain('"monto_centavos":100');
  });

  it('no admite el efectivo de la caja', async () => {
    const { error } = await cambiar(await sembrar(), { medio_de_pago: 'efectivo_caja' });
    expect(error?.code).toBe('PG207');
  });

  it('lo ya pagado no se cambia', async () => {
    const id = await sembrar();
    const pago = await pagarComoAdmin(id);
    gastos.push(pago.data!.id);
    const { error } = await cambiar(id, { monto_centavos: 100 });
    expect(error?.code).toBe('PG216');
  });

  it('el encargado tambien lo cambia', async () => {
    const id = await sembrar();
    expect((await cambiar(id, { monto_centavos: 100 }, 'encargado')).error).toBeNull();
    expect((await filaDe(id)).monto_centavos).toBe(100);
  });

  it.each(['invitado', 'caja', 'desactivado', 'adminOtroLocal'] as const)(
    '%s no lo cambia',
    async (rol) => {
      const id = await sembrar();
      await cambiar(id, { monto_centavos: 100 }, rol);
      expect((await filaDe(id)).monto_centavos).toBe(800000);
    },
  );
});

describe('editar solo este pago de un fijo', () => {
  it('cambia el monto, la descripción y el medio', async () => {
    const id = await delFijo();
    const { error } = await cambiar(id, {
      monto_centavos: 100,
      descripcion: 'Este mes',
      medio_de_pago: 'efectivo',
    });
    expect(error).toBeNull();
    expect((await filaDe(id)).monto_centavos).toBe(100);
  });

  it('no cambia la fecha: con otra, el fijo se cargaría dos veces', async () => {
    const { error } = await cambiar(await delFijo(), { vencimiento: '2099-05-20' });
    expect(error?.code).toBe('PG217');
  });

  it('no cambia la categoría: es la del fijo', async () => {
    const { error } = await cambiar(await delFijo(), {
      categoria_id: await idDeCategoria('Otros'),
    });
    expect(error?.code).toBe('PG217');
  });
});
