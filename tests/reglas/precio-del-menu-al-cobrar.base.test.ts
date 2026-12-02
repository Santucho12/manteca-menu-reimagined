import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { guardarVentaDelMostrador } from '../../src/lib/vender/escritura';
import { clienteSecretoDePruebas } from '../clientes';
import { sembrarCategoria, sembrarProducto, type CategoriaSembrada } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, ventaDe } from '../ventas-de-prueba';

// La venta guarda el precio que tenía el menú al cobrar: un aumento posterior no agranda lo que
// se dejó de cobrar (revisión de Reportes, pedido 129).
const HOY = diaEnArgentina(new Date());
const ventas: string[] = [];
let categoria: CategoriaSembrada;
let producto: { id: string };

beforeAll(async () => {
  categoria = await sembrarCategoria();
  producto = await sembrarProducto(categoria); // $1.000 en su primera forma
}, 30_000);

afterAll(() => borrarVentas(ventas, { categoriasDelMenu: [categoria.id] }), 30_000);

const forma = () => categoria.presentaciones[0]!.id;

// Dos unidades a $600 cada una, con el precio cambiado a mano.
async function venderEnPromo() {
  const renglon = { productoId: producto.id, presentacionId: forma(), cantidad: 2 };
  const resultado = await guardarVentaDelMostrador(await clienteComo('caja'), {
    clave: crypto.randomUUID(),
    renglones: [{ ...renglon, precioCentavos: 100000, precioEspecial: 60000 }],
    motivoPrecio: 'Promo de prueba',
    pagos: [{ medio: 'efectivo', montoCentavos: 120000 }],
  });
  if (!resultado.ok) throw new Error(resultado.mensaje);
  ventas.push(resultado.datos.id);
  return resultado.datos.id;
}

async function subirElMenu() {
  const { error } = await clienteSecretoDePruebas()
    .from('precios')
    .update({ monto_centavos: 150000 })
    .eq('producto_id', producto.id)
    .eq('presentacion_id', forma());
  if (error) throw new Error(error.message);
}

async function bajadoDe(venta: string) {
  const admin = await clienteComo('admin');
  const { data, error } = await admin.rpc('reporte_lo_que_no_se_cobro', { desde: HOY, hasta: HOY });
  expect(error).toBeNull();
  return (data as { venta_id: string; bajado_centavos: number }[]).find((f) => f.venta_id === venta)
    ?.bajado_centavos;
}

describe('el precio del menú al cobrar', () => {
  it('cada renglón guarda el precio que tenía el menú', async () => {
    const venta = await venderEnPromo();
    const [renglon] = (await ventaDe(venta)).renglones;
    expect(renglon).toMatchObject({
      precio_unitario_centavos: 60000,
      precio_menu_centavos: 100000,
    });
  });

  it('lo bajado se mide contra ese precio, aunque el menú haya subido después', async () => {
    const venta = await venderEnPromo();
    await subirElMenu();
    // 2 × ($1.000 − $600) = $800, no 2 × ($1.500 − $600).
    expect(await bajadoDe(venta)).toBe(80000);
  });

  it('una venta vieja, sin ese precio, se compara con el menú de hoy', async () => {
    const venta = await venderEnPromo();
    const { error } = await clienteSecretoDePruebas()
      .from('renglones_de_venta')
      .update({ precio_menu_centavos: null })
      .eq('venta_id', venta);
    expect(error).toBeNull();
    // El menú ya está en $1.500: 2 × ($1.500 − $600) = $1.800.
    expect(await bajadoDe(venta)).toBe(180000);
  });
});
