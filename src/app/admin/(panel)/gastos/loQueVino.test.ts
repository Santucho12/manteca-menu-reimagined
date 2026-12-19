import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leer = (ruta: string) => readFileSync(`src/app/admin/(panel)/${ruta}`, 'utf8');

// Editar lo que vino (Santiago, 2026-11-30, pedido 190); vive en Compras desde el pedido 199.
describe('editar lo que vino', () => {
  it('tiene su pantalla, para el encargado y el admin, con la diferencia', () => {
    expect(leer('compras/[id]/editar/page.tsx')).toContain("exigirPaginaYLeer('encargado'");
    const formulario = leer('compras/[id]/editar/FormularioDeLoQueVino.tsx');
    expect(formulario).toContain('<LaDiferencia');
    expect(formulario).toContain('editarLoQueVinoDesdeElPanel');
  });

  // Santiago, 2026-12-19 (pedido 232): en lugar de ver la compra, se edita y se vuelve al gasto.
  it('la ficha del gasto muestra lo pagado y lleva a editar su compra', () => {
    const ficha = leer('gastos/[id]/LoQueVino.tsx');
    expect(ficha).toContain('enlaceParaEditarDesdeElGasto(');
    expect(ficha).toContain('Editar la compra');
    expect(ficha).toContain('lineasDelPago(');
  });

  it('con el gasto anulado, la compra solo se ve', () => {
    expect(leer('gastos/[id]/LoQueVino.tsx')).toContain('Ver la compra');
    expect(leer('gastos/[id]/page.tsx')).toContain('anulado={gasto.anulado}');
  });

  it('se abre desde la compra, desde su por pagar y desde la ventana de pago', () => {
    expect(leer('compras/[id]/PartesDeLaCompra.tsx')).toContain('/editar');
    expect(leer('gastos/por-pagar/[clave]/page.tsx')).toContain('<LoQueVinoPorPagar');
    expect(leer('gastos/Pago.tsx')).toContain('/admin/compras/${compraId}/editar?pagar=1');
  });
});

// Santiago, 2026-11-30 (pedido 196): sin decir qué pasó con la diferencia, la pantalla baja hasta
// ella y la marca en rojo.
describe('la diferencia sin elegir', () => {
  it('no se guarda: baja hasta «La diferencia» y la marca', () => {
    const pedir = leer('compras/pedirLaDiferencia.ts');
    expect(pedir).toContain('faltaElegirQuePaso(');
    expect(pedir).toContain('bajarSuaveHasta(ID_DE_LA_DIFERENCIA)');
    expect(leer('compras/[id]/editar/FormularioDeLoQueVino.tsx')).toContain('pedirLaDiferencia(');
  });

  it('«La diferencia» se pinta de rojo y dice qué falta', () => {
    const bloque = leer('compras/LaDiferencia.tsx');
    expect(bloque).toContain('id={ID_DE_LA_DIFERENCIA}');
    expect(bloque).toContain("'mal'");
    expect(bloque).toContain('error={marcada}');
    const opciones = readFileSync('src/components/bento/Formulario.tsx', 'utf8');
    expect(opciones).toMatch(/export function Opciones\([^)]*error/);
  });
});
