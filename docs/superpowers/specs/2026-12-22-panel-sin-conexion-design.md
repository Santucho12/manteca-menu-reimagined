# El panel abre sin internet — etapa 1 (pedido 247)

## Para qué

Santiago (2026-12-22): «quiero que ande todo sin internet». Se eligió el camino 1: cada pantalla
abre con lo último que vio y lo que se carga en el local espera y se manda al volver internet, por
etapas. Vender ya cobra sin internet si estaba abierta (pedido 102), pero sin conexión no se puede
abrir ni recargar ninguna pantalla.

## Esta etapa

- Sin internet, toda pantalla del panel que ya se abrió en el equipo vuelve a abrir con lo último
  que mostró, también al recargarla o al llegar desde otra pantalla.
- Arriba, un aviso: «Sin conexión». Si la pantalla se abrió sin internet, dice de qué hora es lo que
  se ve; si se cortó con la pantalla abierta, desde qué hora no hay conexión. Agrega que las ventas
  se guardan y se mandan solas, y que lo demás se guarda cuando vuelva internet.
- Una pantalla que nunca se abrió con internet en el equipo muestra una página que lo dice, en
  castellano, con el enlace a Vender.
- Salir borra lo guardado en el equipo: al llegar a Ingresar se vacía (por Salir o porque la cuenta
  se desactivó).
- No se guardan Ingresar, Crear cuenta, Cambiar contraseña ni Salir, ni nada de otro dominio (la
  base, las fotos).

Fuera de esta etapa: guardar sin internet el cierre, lo anotado en Caja y los gastos (pedidos aparte);
bajar por adelantado las pantallas que nunca se abrieron.

## Enfoques

1. **Trabajador del navegador (service worker) propio, siempre pidiendo primero a internet** —
   elegido. Con internet todo sale de la red como hoy; sin internet responde lo último guardado.
   No hay datos viejos mientras hay conexión, y anda igual en desarrollo y en producción.
2. Guardar primero y actualizar después (stale-while-revalidate): más rápido, pero con internet
   mostraría números viejos un instante; en un sistema de caja confunde.
3. `experimental.useOffline` de Next: solo espera a que vuelva la conexión; no abre nada sin internet.

## Cómo

- El trabajador se sirve en `/sw.js` desde un route handler estático que arma su código con las
  funciones de `src/lib/sinConexion/trabajador.ts` (puras, con su test), y controla solo `/admin/`.
- Guarda: las páginas del panel (pedidos de navegación) y los archivos propios del sitio
  (`/_next/static`, letras, imágenes, estilos y código del mismo dominio). Sin internet, una página
  sin guardar se busca sin sus filtros (la misma ruta sin `?…`) y, si tampoco está, la página de
  «sin conexión». Como mucho 300 cosas guardadas: pasado eso se borran las más viejas.
- El aviso es un componente del marco del panel; el layout le pasa la hora en que se armó la página.
  El texto sale de `textoSinConexion` (puro, con su test).
- Ingresar vacía lo guardado al abrirse.

## Restricciones (CLAUDE.md)

TDD; nada simulado (la prueba en vivo corta la conexión con Playwright, `context.setOffline`);
funciones de hasta 20 líneas en `.ts`, componentes de 80, archivos de 300; todo en castellano
rioplatense; hecho es `npm run verificar` y `npm run e2e`; publicar lo decide Santiago.

## Plan

1. `src/lib/sinConexion/trabajador.ts`: `seGuarda`, `sinFiltros`, `paginaSinConexion` y el código
   del trabajador; tests puros. Route handler `src/app/sw.js/route.ts`.
2. `src/lib/sinConexion/aviso.ts`: `textoSinConexion`; tests puros. Componentes `AvisoSinConexion`
   (con el registro del trabajador) en el marco y `OlvidarLoGuardado` en Ingresar.
3. `e2e/panel-sin-conexion.spec.ts`: abre Vender y Ventas con internet; sin internet vuelve a abrir
   Vender con el aviso, pasa a Ventas por su enlace, y una pantalla nunca abierta muestra la página
   de sin conexión; después de Salir, sin internet Vender ya no abre.
