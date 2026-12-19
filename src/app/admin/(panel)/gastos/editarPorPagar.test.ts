import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AYUDAS } from '@/lib/panel/ayudas';

const leer = (ruta: string) => readFileSync(`src/app/admin/(panel)/gastos/${ruta}`, 'utf8');

// Santiago, 2026-11-30 (pedido 185): todas las filas se pueden tocar y editar.
describe('editar desde Próximos pagos', () => {
  it('la fila entera lleva a editar, sin tapar los botones', () => {
    const proximos = leer('Proximos.tsx');
    expect(proximos).toContain('enlace={enlaceDelPorPagar}');
    expect(proximos).toContain('relative z-10');
    expect(proximos).toContain('accionesAbajo=');
    expect(proximos).not.toContain('function Nombre(');
  });

  it('la pantalla es del encargado y del admin, y en un fijo ofrece las dos opciones', () => {
    expect(leer('por-pagar/[clave]/page.tsx')).toContain("exigirPaginaYLeer('encargado'");
    const formulario = leer('por-pagar/[clave]/FormularioDePorPagar.tsx');
    expect(formulario).toContain('Solo este pago');
    expect(formulario).toContain('Editar el gasto fijo');
  });

  it('el «Cómo funciona» lo cuenta', () => {
    const temas = AYUDAS.gastos.temas.flatMap((tema) => tema.puntos).join(' ');
    expect(temas).toContain('Tocá una fila para editarla');
  });
});
