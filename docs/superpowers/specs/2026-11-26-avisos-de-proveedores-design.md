# Avisos de Proveedores en Inicio (pedido 125)

Santiago (2026-11-26) eligió, de siete ideas, las 1, 2, 4, 5 y 6 («aplica, 1,2,4,5,y6»), y pidió
que el pedido sin recibir avise desde 1 semana (antes 5 días). Los demás números los puso Claude
y se le informan; son constantes.

| Aviso | Cuenta | Un caso lleva a | Varios | Suma |
|---|---|---|---|---|
| Pedido sin recibir (cambia) | Armado hace **7 días** o más | El proveedor | Proveedores | Pedidos |
| ¿Cargado dos veces? | Dos gastos sin anular y no fijos del mismo proveedor y monto, el mismo día o con 1 de diferencia; el más nuevo, de los últimos 7 días | El gasto más nuevo | Gastos | Pares |
| Deuda vencida | Lo anotado a un proveedor, sin pagar y vencido; uno por proveedor, con el total y desde cuándo | Su ficha («Lo que le debés») | Proveedores | Proveedores |
| Llegó de menos | Pedido recibido en los últimos 7 días con algún artículo que llegó menos de lo pedido | El gasto con lo que vino | Proveedores | Pedidos |
| Pago fuera de lo normal | Gasto no fijo de los últimos 7 días, 4 veces o más la mediana de lo pagado a ese proveedor en los 90 días anteriores, con al menos 4 pagos | El gasto | Gastos | Gastos |
| Compras sin detalle | Gastos de Mercadería de los últimos 30 días sin lo que vino, de un proveedor que tiene algo en «Qué le comprás» | El gasto si es uno; si no, su ficha | Gastos, solo la mercadería | Gastos |

- Todos van en el grupo **Proveedores** de «Ver todos» y suman en **Proveedores** en la barra,
  aunque el enlace vaya a Gastos: el grupo y el ícono salen de la sección del aviso.
- El aviso de pagos de Gastos deja de contar lo **vencido** que tiene proveedor, para no avisarlo
  dos veces. Lo que vence esta semana sigue ahí. La pantalla de Gastos no cambia.
- Van al final de la lista, en rojo, con el tacho de siempre. Sin migración: lecturas con la
  sesión del admin y RLS, por tandas de 1.000.

## Restricciones

TDD sin mocks (lo puro directo; lo de base contra `mantecatest`). Funciones de `.ts` hasta 20
líneas y archivos hasta 300; la lógica no vive en los `.tsx`. Español con voseo, plata en
centavos enteros y hoy como parámetro. Sin push. El e2e, solo si Santiago lo pide.
