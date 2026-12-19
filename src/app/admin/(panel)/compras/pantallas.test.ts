import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AYUDAS } from '@/lib/panel/ayudas';

// Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199).
const COMPRAS = 'src/app/admin/(panel)/compras';
const leer = (ruta: string) => readFileSync(`${COMPRAS}/${ruta}`, 'utf8');
/** Todo lo de una carpeta junto: las piezas se pueden repartir en varios archivos. */
const carpeta = (ruta: string) =>
  readdirSync(`${COMPRAS}/${ruta}`)
    .filter((archivo) => /\.tsx?$/.test(archivo) && !archivo.endsWith('.test.ts'))
    .map((archivo) => leer(`${ruta}/${archivo}`))
    .join('\n');

describe('Compras, en la barra lateral', () => {
  it('es una sección del grupo Mercadería, con su «Cómo funciona»', () => {
    const barra = readFileSync('src/lib/acceso/estados.ts', 'utf8');
    expect(barra).toMatch(/clave: 'compras',\s+href: '\/admin\/compras'/);
    expect(AYUDAS.compras.temas.length).toBeGreaterThan(0);
  });
});

describe('las pantallas de Compras', () => {
  it('la lista: el encargado y el admin, por mes y proveedor, con Nueva compra', () => {
    const lista = leer('page.tsx');
    expect(lista).toContain("exigirPaginaYLeer('encargado'");
    expect(lista).toContain('listarCompras(');
    expect(lista).toContain('name="proveedor"');
    expect(lista).toContain('/admin/compras/nueva');
  });

  it('la compra nueva: uno o más proveedores, cada uno con sus artículos y su pago', () => {
    expect(leer('nueva/page.tsx')).toContain('compraNueva(');
    const nueva = carpeta('nueva');
    for (const pieza of ['useFieldArray', 'Agregar otro proveedor', 'Ya lo pagué', 'Lo pago el']) {
      expect(nueva).toContain(pieza);
    }
    expect(nueva).toContain('cargarComprasDesdeElPanel');
  });

  // Santiago, 2026-12-10: al cargar es opcional, por si ya la tiene; si no, se anota al editar.
  it('la factura es opcional al cargar y se anota al editar', () => {
    expect(carpeta('nueva')).toContain('etiqueta="Número de factura (opcional)"');
    expect(leer('[id]/editar/FormularioDeLoQueVino.tsx')).toContain('etiqueta="Factura"');
  });

  it('la ficha: mandar el pedido, editarla y anularla', () => {
    const ficha = carpeta('[id]');
    for (const pieza of ['enlaceDelPedido(', '/editar', 'anularCompraDesdeElPanel']) {
      expect(ficha).toContain(pieza);
    }
  });

  // Santiago, 2026-11-30 (pedido 203).
  it('desde la ficha se vuelve a pedir, y al pedir se recuerda lo que te debe', () => {
    expect(carpeta('[id]')).toContain('?repetir=');
    expect(carpeta('[id]')).toContain('Volver a pedir');
    const nueva = leer('nueva/page.tsx');
    expect(nueva).toContain('compraRepetida(');
    expect(nueva).toContain('teDeben(');
    expect(carpeta('nueva')).toContain('<LoQueTeDebe');
  });

  it('editar lo que vino se mudó de Gastos a Compras', () => {
    expect(existsSync(`${COMPRAS}/[id]/editar/page.tsx`)).toBe(true);
    expect(existsSync('src/app/admin/(panel)/gastos/lo-que-vino')).toBe(false);
  });
});
