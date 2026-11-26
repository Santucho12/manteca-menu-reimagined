import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// La mercaderia en Gastos (Santiago, 2026-11-25, pedido 118): las pantallas de Compras pasan a
// Gastos y a la ficha del proveedor, y la seccion Compras se va.
const PANEL = 'src/app/admin/(panel)';
const leer = (ruta: string) => readFileSync(`${PANEL}/${ruta}`, 'utf8');

describe('la mercaderia en Gastos', () => {
  it('«Cargar con lo que vino» vive en Gastos y recibe un pedido', () => {
    const pagina = leer('gastos/mercaderia/page.tsx');
    expect(pagina).toContain('Cargar con lo que vino');
    expect(pagina).toContain('<FormularioDeCompra');
    expect(pagina).toContain('pedido');
    expect(pagina).toContain('href="/admin/gastos"');
  });

  it('«Agregar qué vino» se abre desde el gasto', () => {
    const pagina = leer('gastos/[id]/que-vino/page.tsx');
    expect(pagina).toContain('Agregar qué vino');
    expect(pagina).toContain('<FormularioDesdeGasto');
  });

  it('cada compra tiene su direccion en Gastos, que lleva a donde se la ve', () => {
    const pagina = leer('gastos/compra/[id]/page.tsx');
    expect(pagina).toContain('redirect(');
    expect(pagina).toContain('destinoDeLaCompra');
    expect(leer('gastos/mercaderia/useCargarCompra.ts')).toContain('enlaceDeLaCompra(');
  });

  it('la ficha del gasto muestra lo que vino y deja agregarlo o sacarlo', () => {
    expect(leer('gastos/[id]/page.tsx')).toContain('<LoQueVino');
    const bloque = leer('gastos/[id]/LoQueVino.tsx');
    expect(bloque).toContain('que-vino');
    expect(bloque).toContain('Sacar lo que vino');
  });

  it('Pagados filtra la mercaderia y Cargar gasto ofrece cargarla con lo que vino', () => {
    expect(leer('gastos/Pagados.tsx')).toContain('Solo la mercadería');
    expect(leer('gastos/FormularioDeGasto.tsx')).toContain('<AvisoDeMercaderia');
    expect(leer('gastos/AvisoDeMercaderia.tsx')).toContain('Cargar con lo que vino');
    expect(leer('gastos/ParaClasificar.tsx')).not.toContain('desde-gasto');
  });

  // El diseño del 118 la pedía y no se veía en ningún lado.
  it('Pagados marca la mercaderia con detalle, tambien en lo pagado del proveedor', () => {
    const pagados = leer('gastos/Pagados.tsx');
    expect(pagados).toContain('marcaDeDetalle(');
    expect(pagados.match(/<ConDetalle/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('la ficha del proveedor arma el pedido y lista los que no se recibieron', () => {
    const ficha = leer('proveedores/[id]/page.tsx');
    expect(ficha).toContain('Armar pedido');
    expect(ficha).toContain('<PedidosSinRecibir');
    expect(ficha).not.toContain('<ComprasDelProveedor');
    expect(leer('proveedores/[id]/pedido/page.tsx')).toContain('<FormularioDePedido');
    const pedidos = leer('proveedores/[id]/PedidosSinRecibir.tsx');
    expect(pedidos).toContain('Recibir');
    expect(pedidos).toContain('/admin/gastos/mercaderia?pedido=');
  });

  it('ya no hay seccion Compras', () => {
    expect(existsSync(`${PANEL}/compras`)).toBe(false);
  });
});
