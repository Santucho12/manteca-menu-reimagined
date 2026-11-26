-- Reversa de 20261126120000_cambiar_pedido: no toca datos. Los pedidos cambiados quedan como
-- estan: el anterior anulado y el nuevo vigente.

drop function if exists public.compras_cambiar_pedido(jsonb);
