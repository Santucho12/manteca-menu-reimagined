# Avisos de Menú en Inicio (pedido 121)

Acordado en el chat el 2026-11-26. Santiago eligió tres ideas de una primera tanda (forma sin
medida, producto sin receta y un más vendido que deja poco) y tres de otra (producto sin precio,
precio mal tipeado y categoría vacía), y pidió verlos con datos de prueba («llena la db para que
pueda ver esas alertas reales»). Se construyó con las dos opciones recomendadas en el chat:
contar cada producto sin receta y no repetir en «más vendido» los que ya están debajo del mínimo.

Las reglas, con sus números, y a dónde suma cada uno están en `docs/modulos/09-inicio.md`,
«Avisos de Menú». Dos reglas se ajustaron al mirar los datos, para no avisar en falso: «sin
precio» es sin ningún precio, y «mal tipeado» arranca en 4 veces.

## Restricciones

TDD sin mocks (lo puro directo; lo que lee, contra `mantecatest`). Funciones de `.ts` hasta 20
líneas y archivos hasta 300. Español con voseo, plata en centavos enteros y hoy como parámetro.
Sin migración y sin push; el e2e, solo si Santiago lo pide. Decide Santiago: la base real,
publicar y toda excepción.
