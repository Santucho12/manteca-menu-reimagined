import { describe, expect, it } from 'vitest';
import { PAGINA_SIN_CONEXION, REGLAS, TRABAJADOR } from './trabajador';

// Pedido 247: el panel abre sin internet. Las reglas van como código del trabajador del navegador;
// el test corre ese mismo código, el que se sirve en /sw.js.
type Pedido = { url: string; metodo: string; modo: string; destino: string };
const reglas = new Function(`${REGLAS}; return { seGuarda, sinFiltros };`)() as {
  seGuarda: (pedido: Pedido, origen: string) => boolean;
  sinFiltros: (url: string) => string;
};

const ORIGEN = 'https://www.mantecabakeryar.com';
const pagina = (ruta: string): Pedido => ({
  url: ORIGEN + ruta,
  metodo: 'GET',
  modo: 'navigate',
  destino: 'document',
});

describe('qué guarda el panel para abrir sin internet', () => {
  it('las pantallas del panel, con o sin filtros', () => {
    expect(reglas.seGuarda(pagina('/admin/vender'), ORIGEN)).toBe(true);
    expect(reglas.seGuarda(pagina('/admin/ventas?medio=efectivo'), ORIGEN)).toBe(true);
    expect(reglas.seGuarda(pagina('/admin'), ORIGEN)).toBe(true);
  });

  it('no guarda el ingreso, la cuenta nueva, el cambio de contraseña ni Salir', () => {
    for (const ruta of ['/admin/ingresar', '/admin/registro', '/admin/salir'])
      expect(reglas.seGuarda(pagina(ruta), ORIGEN)).toBe(false);
    expect(reglas.seGuarda(pagina('/admin/cambiar-contrasena'), ORIGEN)).toBe(false);
  });

  it('no guarda la carta, lo que no es GET ni lo de otro dominio', () => {
    expect(reglas.seGuarda(pagina('/'), ORIGEN)).toBe(false);
    expect(reglas.seGuarda({ ...pagina('/admin/gastos/nuevo'), metodo: 'POST' }, ORIGEN)).toBe(
      false,
    );
    const base = { ...pagina('/admin'), url: 'https://abc.supabase.co/rest/v1/ventas' };
    expect(reglas.seGuarda({ ...base, modo: 'cors', destino: '' }, ORIGEN)).toBe(false);
  });

  it('guarda el código, los estilos, las letras y las imágenes del sitio', () => {
    const archivo = (ruta: string, destino: string) => ({
      url: ORIGEN + ruta,
      metodo: 'GET',
      modo: 'no-cors',
      destino,
    });
    expect(reglas.seGuarda(archivo('/_next/static/chunks/a1.js', 'script'), ORIGEN)).toBe(true);
    expect(reglas.seGuarda(archivo('/_next/static/media/inter.woff2', 'font'), ORIGEN)).toBe(true);
    expect(reglas.seGuarda(archivo('/menu/logo.png', 'image'), ORIGEN)).toBe(true);
    // Los datos que Next pide al pasar de pantalla no: son de ese momento y de esa sesión.
    expect(reglas.seGuarda(archivo('/admin/ventas?_rsc=1x', ''), ORIGEN)).toBe(false);
  });

  it('sin la pantalla con sus filtros, busca la misma sin ellos', () => {
    expect(reglas.sinFiltros(`${ORIGEN}/admin/ventas?medio=qr#arriba`)).toBe(
      `${ORIGEN}/admin/ventas`,
    );
  });
});

describe('el trabajador y su página de sin conexión', () => {
  it('trae las reglas y solo atiende lo que se guarda', () => {
    expect(TRABAJADOR).toContain(REGLAS);
    expect(TRABAJADOR).toContain("addEventListener('fetch'");
  });

  it('la página dice qué pasa en castellano y lleva a Vender', () => {
    expect(PAGINA_SIN_CONEXION).toContain('<html lang="es-AR">');
    expect(PAGINA_SIN_CONEXION).toContain('Sin conexión');
    expect(PAGINA_SIN_CONEXION).toContain(
      'Esta pantalla todavía no se abrió con internet en este equipo',
    );
    expect(PAGINA_SIN_CONEXION).toContain('href="/admin/vender"');
  });
});
