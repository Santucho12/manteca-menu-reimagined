# Arreglos de Proveedores (pedido 124)

De la revisión lógica del módulo (2026-11-26). Santiago eligió del 1 al 6; el 7 (que el precio de
referencia siga contando después de la primera compra) queda afuera.

## Qué cambia

1. **Lo pagado este año** va de a 25 con paginado. El contador cuenta solo lo no anulado; lo
   anulado se sigue viendo, tachado.
2. **Proveedor desactivado:** la ficha no ofrece «Armar pedido», «Agregar» en «Qué le comprás» ni,
   en sus pedidos, «Recibir» y «Cambiar»; quedan WhatsApp, «Copiar» y «Anular pedido». Las
   pantallas de armar o recibir un pedido y de sumar lo que se le compra llevan a su ficha. Antes
   de desactivar uno con pedidos sin recibir, la ficha lo avisa.
3. **Lo que le debés:** la ficha lista lo anotado a ese proveedor sin pagar, con su vencimiento.
   Lo que vence dentro de 30 días (o ya venció) lleva a Gastos con el pago abierto; lo de más
   adelante no lleva a ningún lado, porque Gastos todavía no lo muestra.
4. **Total estimado del pedido:** al armarlo, cantidad por el último precio de cada artículo (o el
   de referencia), diciendo cuántos no tienen precio. No va en el mensaje al proveedor.
5. **Cambiar un pedido:** se abre con lo pedido. Al guardar, en un solo paso se anula el anterior
   («Se cambió el pedido») y se crea el nuevo, que conserva la fecha del anterior para que el
   aviso de pedido atrasado no vuelva a empezar. Nada se borra.
6. **Copiar el pedido:** el mismo texto del WhatsApp, al portapapeles; sirve sin teléfono.

## Base

Función `compras_cambiar_pedido(datos)` (`security definer`, solo admin): con la misma clave
devuelve lo ya creado; si el pedido no está pendiente o es de otro proveedor, `PU306`; las demás
reglas son las de `compras_pedir`. Con su reversa.

## Restricciones

TDD sin mocks (lo puro directo; lo de base contra `mantecatest`). Funciones de `.ts` hasta 20
líneas, componentes hasta 80 y archivos hasta 300; la lógica no vive en los `.tsx`. Español con
voseo y plata en centavos enteros. La migración se aplica solo a `mantecatest`; pasarla a pruebas
y a la real lo decide Santiago. Sin push. El e2e, solo si Santiago lo pide.
