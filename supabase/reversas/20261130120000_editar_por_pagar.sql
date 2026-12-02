-- Reversa de 20261130120000_editar_por_pagar: lo por pagar deja de poder editarse. Lo que ya se
-- haya editado queda como esta.

revoke update (vencimiento, categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago)
  on table public.gastos_por_pagar from authenticated;
drop trigger if exists reglas_de_edicion on public.gastos_por_pagar;
drop function if exists public.reglas_de_edicion_de_por_pagar();
