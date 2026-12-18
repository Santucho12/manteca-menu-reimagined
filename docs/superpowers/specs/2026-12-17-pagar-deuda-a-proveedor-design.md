# Pagar la deuda a un proveedor (pedido 227)

Pedido de Santiago (2026-12-17). Decisiones tomadas en el chat: 1A, 2A, 3A y 4A.

## Para qué

Hoy cada cosa por pagar a un proveedor se paga entera y de a una («Marcar como pago»). En el
local se le paga al proveedor lo que se puede: a veces dos facturas de tres, a veces un monto
(«le pago $350.000 y le quedan $100.000»). Los pagos parciales estaban afuera desde el pedido 65;
Santiago decide sumarlos.

## Qué hace

- En la ficha del proveedor, si tiene algo por pagar, un botón **«Pagar deuda»** abre una ventana:
  - sus cosas por pagar, de la más vieja a la más nueva (por vencimiento), cada una con su casilla,
    su vencimiento y lo que falta pagar; todas tildadas de entrada;
  - **«Cuánto pagás»**: se completa con la suma de lo tildado, y se puede escribir otro monto
    menor;
  - el medio de pago, la fecha del pago, el número de factura (opcional) y, si el proveedor tiene
    saldo a favor, «Saldo a favor que usás», como en «Marcar como pago»;
  - un renglón que dice cómo queda: «Pagás 2 facturas enteras y $50.000 de la tercera. Le quedan
    $100.000».
- **El monto va a lo tildado, de lo más viejo a lo más nuevo (1A).** Lo que no alcanza a cubrir
  entero queda pagado en parte.
- **Lo pagado en parte sigue en Próximos pagos, con lo que falta (2A):** «Faltan $100.000 de
  $150.000», en Próximos pagos y en la ficha del proveedor.
- **En Pagados, un pago por cada cosa pagada (3A)**, con lo que se le pagó a cada una: dos de
  $150.000 y uno de $50.000. Cada pago es un gasto como los de hoy, con su categoría, su
  proveedor y su medio.
- **No se paga de más (4A):** el monto no puede pasar lo tildado. «Le debés $450.000.»
- El saldo a favor usado cuenta dentro de «Cuánto pagás» y se aplica a los primeros pagos.
- «Marcar como pago» de cada fila sigue como hoy, entero.
- Solo el admin. Caja no ve proveedores.

## Cómo se guarda (técnico)

- **Un pago parcial no cambia la regla de un pago por cada cosa por pagar.** Pagar en parte es
  pagar la cosa por pagar por un monto menor y dejar, en el mismo momento, una cosa nueva por
  pagar con lo que falta. Es lo mismo que ya hace una compra que se pagó de menos (la diferencia
  que queda por pagar, `diferencia_de`).
- `gastos_por_pagar` suma dos columnas:
  - `queda_de_pago uuid` → el gasto (pago parcial) del que salió este resto;
  - `original_id uuid` → la primera cosa por pagar de la cadena, para decir «de $150.000».
  - En una compra, el resto lleva también `diferencia_de` = ese pago, para que editar lo que vino
    no lo cuente dos veces.
- Una función de la base, `proveedores_pagar_deuda(datos jsonb)`, hace todo en una transacción:
  controla que lo elegido sea del proveedor y siga por pagar, que el monto sea positivo y no pase
  lo elegido, reparte de lo más viejo a lo más nuevo, carga cada pago y deja el resto. Se corta
  con su código de error si algo no cierra; no queda nada a medias.
- `datos_del_por_pagar` deja pagar por menos solo dentro de esa función: la compra paga hoy
  siempre lo que vino.
- `pagos_pendientes` devuelve también `original_centavos` (el monto de la primera de la cadena)
  para el «Faltan X de Y».
- **Anular un pago parcial** anula también lo que quedó por pagar de él, si todavía no se pagó:
  la cosa original vuelve entera a Próximos pagos, como hoy. Si ese resto ya tiene un pago, la
  base no deja: «Primero anulá el pago de lo que quedaba».
- Auditoría: cada pago y cada resto quedan como cualquier gasto y cualquier cosa por pagar.

## Fuera de alcance

- Pagar a varios proveedores juntos.
- Pagar de más y dejar saldo a favor (4B).
- Elegir a mano cuánto va a cada factura (1B).

## Restricciones globales

- TDD: test primero y verlo fallar; tests reales contra la base de pruebas, sin mocks.
- Plata en centavos enteros (`bigint`, `_centavos`).
- Funciones de hasta 20 líneas en `.ts`, componentes de hasta 80, archivos de hasta 300; la lógica
  en `.ts`.
- Español rioplatense con voseo en pantalla; nombres en español.
- Nada se borra: se anula con motivo. Toda escritura deja auditoría.
- La migración en la base real la autoriza Santiago al publicar.
- Cierre: `npm run verificar` y `npm run e2e` (o lo que Santiago decida acotar).
