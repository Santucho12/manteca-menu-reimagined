# Avisos de Materia prima en Inicio (pedido 120)

Acordado en el chat el 2026-11-26. Santiago eligió las ideas 1, 2, 4, 5 y 6, vio el diseño con
sus números y pidió hacerlo («primero hace lo de materia prima»). Después pidió subirlos («exagera un
poco mas esos numeros»): la suba pasó de 10 a 20 %, la diferencia de 15 a 25 % y el pedido de 3 a
5 días. Las ventanas de 7 y 60 días quedaron. Que el aviso de proveedores pueda repetirse lo dejó a
criterio de Claude: queda como estaba diseñado.

## Avisos

Uno por tipo en «Para atender». Con un solo caso lo nombra y lleva a él.

| Tipo | Cuándo | Un caso lleva a | Varios llevan a |
|---|---|---|---|
| Sin precio | Insumo activo, en una receta activa de un producto activo, sin costo | Su ficha | `/admin/materia-prima?sin_precio=1` (filtro nuevo) |
| Suba | La última compra del insumo es de hoy o de los 6 días anteriores y sale 20 % o más por unidad de uso que la compra anterior | Su ficha | Materia prima |
| Desactivado en uso | Insumo desactivado en una receta activa de un producto activo | Su ficha | Materia prima, desactivados |
| Más caro con un proveedor | Insumo activo con 25 % o más por unidad de uso entre dos proveedores | Su ficha | Materia prima |
| Pedido sin recibir | Pedido sin anular armado hace 5 días o más | El proveedor | El proveedor si es uno solo; si no, Proveedores |

## Reglas

- Se compara por unidad de uso: precio de la forma dividido lo que trae.
- Suba: la compra anterior puede ser de otro proveedor o presentación. Dos renglones de una
  misma compra no son «anterior».
- Entre proveedores, solo envases del mismo tamaño (cambio de Santiago al verlo con sus datos:
  la bolsa grande contra el paquete chico avisaba siempre). Dentro de cada tamaño, de cada uno, su mejor precio actual (el de su última compra de cada forma o,
  si no hay, el de referencia), solo con uniones, formas y proveedores activos. Se descartan los
  precios de más de 60 días (la fecha de la compra o la del último cambio de la referencia).
- Van al final de la lista, en rojo, en los grupos «Materia prima» y «Proveedores».
- Barra lateral: el diseño decía que no sumaban. Santiago lo cambió al verlos («todos estos se
  deben ver en la sidebar»): Materia prima, Proveedores y también Costos suman sus casos.
- Solo el admin (Inicio ya es solo suyo). Se lee con su sesión y RLS, sin migración, por tandas
  de 1.000 filas.
- El tacho los elimina por ese día, como a todos. El de proveedores puede volver cada día.

## Fuera de alcance

Cambiar los números desde la pantalla, avisos guardados y los de Menú (pedido 121).
