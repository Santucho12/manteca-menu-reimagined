import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Las pantallas de Gastos usan lo que encontró la revisión (Santiago, 2026-11-28).
const leer = (archivo: string) => readFileSync(`src/app/admin/(panel)/gastos/${archivo}`, 'utf8');

describe('Gastos, después de la revisión', () => {
  it('No se paga en algo de una compra anula la compra entera', () => {
    const proximos = leer('Proximos.tsx');
    expect(proximos).toContain('noSePaga(item, hoy)');
    expect(proximos).toContain('anularCompraDesdeElPanel');
  });

  it('al pagar algo de una compra, el monto no se cambia', () => {
    const pago = leer('Pago.tsx');
    expect(pago).toContain('ayudaDelMontoDelPago(item)');
    expect(pago).toContain('readOnly={Boolean(item.compraId)}');
  });

  it('en la ficha, el monto de un gasto con lo que vino no se cambia', () => {
    expect(leer('CamposDelGasto.tsx')).toContain('ayudaDelMonto({ deCaja, deCompra })');
    expect(leer('[id]/page.tsx')).toContain('deCompra={detalle !== null}');
  });

  it('lo pagado de arriba dice si está filtrado, y en el celular el mes va debajo del título', () => {
    const pagina = leer('page.tsx');
    expect(pagina).toContain('etiquetaDelPagado(mes, tipo)');
    expect(pagina).toContain('md:hidden');
  });
});
