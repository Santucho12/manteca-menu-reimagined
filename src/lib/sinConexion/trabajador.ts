// El trabajador del navegador (service worker) que deja abrir el panel sin internet (pedido 247).
// Va como texto porque el navegador lo baja suelto desde /sw.js; las reglas tienen su test, que
// corre este mismo texto. Siempre pide primero a internet: con conexión, nada sale de lo guardado.

import { ALMACEN } from './almacen';

/** Qué se guarda y cómo se busca una pantalla sin sus filtros. */
export const REGLAS = String.raw`
const NO_SE_GUARDAN = /^\/admin\/(ingresar|registro|salir|cambiar-contrasena)(\/|$)/;
const ARCHIVOS = ['script', 'style', 'font', 'image'];
function seGuarda(pedido, origen) {
  const url = new URL(pedido.url);
  if (pedido.metodo !== 'GET' || url.origin !== origen) return false;
  if (pedido.modo === 'navigate')
    return /^\/admin(\/|$)/.test(url.pathname) && !NO_SE_GUARDAN.test(url.pathname);
  return url.pathname.startsWith('/_next/static/') || ARCHIVOS.includes(pedido.destino);
}
function sinFiltros(url) {
  const sin = new URL(url);
  sin.search = '';
  sin.hash = '';
  return sin.href;
}
`;

export const PAGINA_SIN_CONEXION = `<!DOCTYPE html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sin conexión · Manteca</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f9fafb;color:#121b2b;font-family:system-ui,sans-serif}
main{max-width:420px;margin:24px;padding:32px;background:#fff;border-radius:32px;box-shadow:0 10px 30px rgba(15,23,42,.08)}
h1{margin:0 0 12px;font-size:26px}p{margin:0 0 20px;color:#475569;line-height:1.6}
a,button{display:inline-block;margin:4px 8px 0 0;padding:12px 20px;border-radius:999px;border:0;font:600 14px system-ui,sans-serif;text-decoration:none;cursor:pointer}
a{background:#121b2b;color:#fff}button{background:#f1f5f9;color:#121b2b}
</style>
</head>
<body>
<main>
<h1>Sin conexión</h1>
<p>Esta pantalla todavía no se abrió con internet en este equipo, así que no hay nada guardado para mostrar. Cuando vuelva la conexión, abrila una vez y después va a abrir también sin internet.</p>
<a href="/admin/vender">Ir a Vender</a><button type="button" onclick="history.back()">Volver</button>
</main>
</body>
</html>`;

// Lo que corre en el navegador. La página de sin conexión se arma en el momento: Salir borra todo
// lo guardado. Una respuesta que redirige (la sesión venció) no se guarda: al
// abrirla sin internet llevaría al ingreso.
const EN_EL_NAVEGADOR = String.raw`
const ALMACEN = '${ALMACEN}';
const TOPE = 300;
const PAGINA = ${JSON.stringify(PAGINA_SIN_CONEXION)};
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (evento) => evento.waitUntil(self.clients.claim()));
async function recortar(almacen) {
  const claves = await almacen.keys();
  await Promise.all(claves.slice(0, Math.max(0, claves.length - TOPE)).map((c) => almacen.delete(c)));
}
async function desdeLaRed(pedido) {
  const respuesta = await fetch(pedido);
  if (respuesta.ok && !respuesta.redirected && respuesta.type === 'basic') {
    const almacen = await caches.open(ALMACEN);
    await almacen.delete(pedido);
    await almacen.put(pedido, respuesta.clone());
    recortar(almacen);
  }
  return respuesta;
}
async function sinRed(pedido) {
  const almacen = await caches.open(ALMACEN);
  const buscar = (clave) => almacen.match(clave, { ignoreVary: true });
  const guardada = await buscar(pedido);
  if (guardada) return guardada;
  if (pedido.mode !== 'navigate') return Response.error();
  const html = { headers: { 'Content-Type': 'text/html; charset=utf-8' } };
  return (await buscar(sinFiltros(pedido.url))) || new Response(PAGINA, html);
}
self.addEventListener('fetch', (evento) => {
  const p = evento.request;
  const pedido = { url: p.url, metodo: p.method, modo: p.mode, destino: p.destination };
  if (!seGuarda(pedido, self.location.origin)) return;
  evento.respondWith(desdeLaRed(p).catch(() => sinRed(p)));
});
`;

/** El código entero que se sirve en /sw.js. */
export const TRABAJADOR = REGLAS + EN_EL_NAVEGADOR;
