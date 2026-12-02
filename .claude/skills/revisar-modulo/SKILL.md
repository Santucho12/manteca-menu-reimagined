---
name: revisar-modulo
description: Usar cuando Santiago elige un módulo del Sistema Manteca para revisarlo y completarlo («/revisar-modulo proveedores», «revisá el módulo Gastos», «¿está completo Caja?», «ahora vamos con Menú»). Analiza si el módulo y todos sus «Cómo funciona» están completos, corrige y agrega lo que haga falta, lo pasa en limpio, lista sus avisos de Inicio y propone cuatro avisos nuevos. A diferencia de verificacion-funcional, que solo detecta, esta arregla.
---

# Revisar un módulo

Santiago recorre el sistema módulo por módulo. Cada vuelta responde lo mismo: si el módulo
está completo, si se explica bien en la pantalla, qué avisa en Inicio y qué más podría avisar.

**Qué módulo.** El que venga en los argumentos o en el pedido. Si no está claro cuál, se
pregunta antes de empezar. Un módulo por vez.

## Qué se hace sin preguntar y qué se pregunta

Pedir esta skill es el OK de Santiago (2026-11-26: «en caso de que haya que corregir algo, lo
corrige o, si hay que agregar algo, lo agrega») para:

- corregir lo que esté mal: algo que no hace lo que la pantalla, su ayuda o su definición dicen;
- agregar lo que le falta al módulo para estar completo: lo decidido que no está y también lo
  que, sin estar escrito, hace falta para que lo que ya hace se pueda usar de punta a punta
  (como los casos de la sección 2). Lo que se agregue sin haber estado escrito se anota en el
  archivo del módulo y se señala en el informe, para que pueda pedir que se saque;
- completar y corregir los «Cómo funciona» y poner al día los documentos del módulo.

Se pregunta antes, con el resto ya hecho, solo si:

- cambia una regla del negocio o algo ya decidido con él, incluido lo que el módulo deja fuera
  de alcance;
- depende de cómo trabaja Manteca: si no está escrito, no se supone;
- es de la segunda fase, o es una función grande nueva, que lleva spec y plan con su OK
  (`CLAUDE.md`);
- es publicar, aplicar una migración fuera de la base de pruebas, borrar datos o una excepción.

Los avisos nuevos **se proponen y no se construyen** hasta que Santiago elija.

## 1. Antes de mirar

- `git status`: puede haber otra sesión en la misma carpeta. Sus cambios sin commitear no se
  tocan ni se commitean. Si está cambiando archivos de este módulo, se avisa y no se editan.
- La definición: `docs/modulos/` (vale sobre la propuesta), `docs/producto.md`, la sección de
  `PROPUESTA.md` y los pedidos del módulo en `PEDIDOS.md`. Lo que figura como «Fuera de
  alcance» o de la segunda fase no es un faltante.

| Módulo | Pantallas en `src/app/admin/(panel)/` | Definición |
|---|---|---|
| usuarios | `usuarios`, `cuenta` | `01-usuarios.md` |
| menu | `menu` (y la carta, `src/app/(carta)`) | `02-menu.md` |
| proveedores | `proveedores` | `03-proveedores.md`, `12-compras.md` (pedidos) |
| gastos | `gastos` | `04-gastos.md`, `12-compras.md` |
| ventas | `ventas`, `vender` | `05-ventas.md` |
| caja | `caja` | `06-cierres-de-caja.md` |
| auditoria | `auditoria` | `07-auditoria.md` |
| reportes | `reportes` | `08-reportes.md` |
| inicio | `page.tsx` del panel (piezas en `src/components/inicio`) | `09-inicio.md` |
| materia-prima | `materia-prima` | `10-materia-prima.md` |
| costos | `costos` | `11-costos.md` |
| compras | No tiene sección: vive en `gastos` y `proveedores` (pedido 118) | `12-compras.md` |

La lógica está en `src/lib/<módulo>/`. Compras y Gastos comparten carpetas.

## 2. ¿Está completo?

Se sigue el flujo real en el código, como en `revision-logica` (pasos 1 a 3), pantalla por
pantalla. Que compile y los tests pasen no alcanza. Estos son los huecos que ya aparecieron:

- **Listas cortadas.** Una lista sin paginado muestra solo su primera tanda. Compará con
  cuántas filas hay de verdad en los datos de ejemplo, con una consulta de solo lectura.
- **Acciones que la base rechaza.** Botones ofrecidos para algo desactivado, anulado o sin
  permiso, que recién fallan al guardar.
- **Datos calculados que no se ven**, o a la vista sin significar nada.
- **Cruces con otros módulos.** Anular revierte todo lo que generó, cada enlace lleva a donde
  se resuelve y nada se cuenta dos veces.
- **Roles.** Quien no debe, recibe rechazo.
- **Los dos tamaños.** Capturas en computadora y celular, abiertas y miradas: filas donde el
  texto queda sin lugar, botones cortados, listas que tapan otras cosas.

Lo que no se llegó a mirar se dice como «sin revisar», nunca como completo.

## 3. Los «Cómo funciona»

- Se miran todas, sacadas de las pantallas del módulo y no de la memoria: la propiedad
  `ayuda` de cada pantalla (a veces cambia según el rol: `ayuda={admin ? … : …}`), los usos de
  `AYUDAS.<clave>` (así la carga Inicio) y las explicaciones chicas dentro de una pantalla.
  La lista completa de claves está en `ClaveDeAyuda`, en `ayudasDeLaBase.ts`, y los textos en
  `src/lib/panel/ayudas*.ts`. Una pantalla sin ayuda también es un faltante.
- Cada ayuda se compara con sus pantallas, en los dos sentidos:
  - **falta:** un botón, filtro, estado, color, regla o plazo que está y no se cuenta;
  - **sobra o miente:** nombres viejos, botones que ya no están, cosas que prometen algo que
    no pasa, números distintos a los del código.
- En español con voseo, explicado a la persona del local.

## 4. En limpio, antes de arreglar

Un mensaje corto con el veredicto y lo encontrado, separado en «lo hago» y «te lo pregunto».
Después se sigue sin esperar con lo de «lo hago». Si no falta nada, se dice y no se inventa
trabajo.

## 5. Corregir, agregar y completar

Con las reglas de siempre (`CLAUDE.md`): el pedido anotado en `PEDIDOS.md` antes de empezar;
cada cambio con su test primero, visto fallar (en una ayuda, las frases que tiene que decir);
`migracion-supabase` y `tests-rls` si toca la base; los documentos del módulo al día, y cierre
con `pre-finish`. Un archivo que pasa de 300 líneas se divide.

## 6. Avisos de Inicio del módulo

Se leen del código: `avisosDeInicio`, en `src/lib/inicio/avisos.ts`, y cada fuente que suma,
con sus umbrales. El número de la barra lateral sale de `src/lib/acceso/servidor.ts`. Van
también los **indirectos**: los de otra sección que dependen de este módulo. Si no tiene
ninguno, se dice.

## 7. Cuatro ideas de avisos nuevos

- Solo con datos que el sistema ya tiene, y nada de la segunda fase.
- Sin repetir un aviso que ya existe, en este módulo o en otro, ni una idea que Santiago ya
  descartó (se anotan en la sección «Ideas de avisos» del archivo del módulo: las ofrecidas,
  y cuáles eligió).
- Cada una con un ejemplo del texto, para qué sirve, a dónde lleva y en qué sección suma.
- Los números que proponés se marcan como tuyos.
- «Para atender» ya tiene muchos tipos de aviso: primero los que cuidan plata, y si uno
  quedaría siempre en la lista, se advierte.

Cuando elija, es un pedido nuevo. Antes de fijar un número, contá cuántos casos daría hoy con
los datos, para que no avise en falso. Si pide verlos, se cargan datos con «PRUEBA» en el
nombre en el local de ejemplo (nunca en el de Manteca ni en la base real), se comprueba qué va
a leer y se borran cuando lo pida, mirando antes que no haya cargado nada encima.

## Informe final

En lenguaje simple, con tablas cortas y sin nombres de archivos que no hagan falta, en este
orden:

```
## <Módulo>: <completo / faltaba X y ya está / queda X>
### Qué hace            (en pocas líneas)
### Qué faltaba         | Qué | Qué hice |
### Para que decidas    (numerado; si no hay nada, no va)
### Cómo funciona       | Ayuda | Cómo estaba | Qué cambié |
### Avisos en Inicio    | Aviso | Cuándo sale | A dónde lleva | Suma en la barra |
### 4 ideas nuevas      (numeradas)
Verificación: qué se corrió, qué no y qué quedó pendiente.
¿Cuáles aplico? Para seguir con otro módulo: /revisar-modulo <nombre>
```
