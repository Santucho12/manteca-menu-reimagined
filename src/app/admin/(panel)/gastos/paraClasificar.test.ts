import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AYUDAS } from '@/lib/panel/ayudas';

// Santiago, 2026-11-29 (pedido 164): al tocar Listo, el gasto se va en el momento. Se guardaba
// bien, pero la fila seguía hasta que terminaba de recargarse toda la pantalla de Gastos.
const fila = readFileSync('src/app/admin/(panel)/gastos/ParaClasificar.tsx', 'utf8');

describe('un gasto para clasificar', () => {
  it('se va apenas se guarda, sin esperar a que se recargue la pantalla', () => {
    expect(fila).toContain('const [clasificado, setClasificado] = useState(false);');
    expect(fila).toContain('if (clasificado) return null;');
  });

  // Santiago, 2026-11-30 (pedido 179): la lista que se abre es la del panel, no la del navegador.
  it('los desplegables son los del panel, no la lista del navegador', () => {
    expect(fila).not.toContain('<select');
    expect(fila).toContain('<SelectTrigger');
    expect(fila).toContain('LISTA_DE_OPCIONES');
  });

  // Santiago, 2026-11-30 (pedido 178): en rojo, como lo que espera que se haga algo.
  it('va en rojo, no en naranja', () => {
    expect(fila).not.toContain('orange');
    expect(fila).toContain('bg-rose-50/60');
    const pagina = readFileSync('src/app/admin/(panel)/gastos/page.tsx', 'utf8');
    const bloque = pagina.slice(
      pagina.indexOf('titulo="Para clasificar"'),
      pagina.indexOf('<ListaParaClasificar'),
    );
    expect(bloque).toContain('tono="mal"');
    expect(bloque).not.toContain('naranja');
  });

  // Santiago, 2026-11-29 (pedido 175): hasta 3 a la vista, el resto con Ver más.
  it('muestra los 3 primeros y despliega el resto con un botón', () => {
    const pagina = readFileSync('src/app/admin/(panel)/gastos/page.tsx', 'utf8');
    expect(pagina).toContain('<ListaParaClasificar');
    const lista = readFileSync('src/app/admin/(panel)/gastos/ListaParaClasificar.tsx', 'utf8');
    expect(lista).toContain('filasVisibles(gastos, abierto)');
    expect(lista).toContain('textoDeVerMas(gastos.length, abierto)');
  });

  it('el «Cómo funciona» lo cuenta', () => {
    const temas = AYUDAS.gastos.temas.flatMap((tema) => tema.puntos).join(' ');
    expect(temas).toContain('Muestra los 3 primeros');
  });

  // Santiago, 2026-11-29 (pedido 168): cada gasto ocupaba demasiado alto.
  it('el desplegable no lleva la etiqueta encima: la dice el lector de pantalla', () => {
    expect(fila).not.toContain('etiqueta="Categoría"');
    expect(fila).toContain('nombre="Categoría"');
    expect(fila).toContain('aria-label={nombre}');
  });

  it('va en una fila baja: poco relleno, el desplegable bajo y el botón chico', () => {
    expect(fila).toContain('py-2.5');
    expect(fila).not.toContain('p-4 ring-1');
    expect(fila).toContain('h-10');
    expect(fila).toContain('tamano="chico"');
  });

  it('primero se va y después se recarga lo demás', () => {
    const seVa = fila.indexOf('setClasificado(true)');
    expect(seVa).toBeGreaterThan(0);
    expect(seVa).toBeLessThan(fila.indexOf('router.refresh()'));
  });
});
