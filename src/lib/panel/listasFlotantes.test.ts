import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Pedido 179: el zoom del panel corría todas las listas flotantes (desplegables, menús, calendario y
// ayudas), que calculan su lugar en píxeles de pantalla, y tapaban su propio botón.
const css = readFileSync('src/app/admin/panel.css', 'utf8').replace(/\r\n/g, '\n');
const regla = (selector: string) => {
  const inicio = css.indexOf(`${selector} {`);
  return inicio < 0 ? '' : css.slice(inicio, css.indexOf('}', inicio));
};

describe('las listas flotantes con el zoom del panel', () => {
  it('el zoom del panel se dice una vez y cambia en el celular', () => {
    expect(css).toContain('--zoom-del-panel: 0.95;');
    expect(css).toContain('--zoom-del-panel: 0.9;');
    expect(css).toContain('zoom: var(--zoom-del-panel);');
  });

  it('la envoltura deshace el zoom y el contenido lo vuelve a poner', () => {
    expect(regla('[data-radix-popper-content-wrapper]')).toContain(
      'zoom: calc(1 / var(--zoom-del-panel));',
    );
    expect(regla('[data-radix-popper-content-wrapper] > *')).toContain(
      'zoom: var(--zoom-del-panel);',
    );
  });
});
