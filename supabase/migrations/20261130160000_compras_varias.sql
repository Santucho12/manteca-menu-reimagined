-- Compras vuelve a ser una seccion (Santiago, 2026-11-30, pedido 199): una carga con uno o mas
-- proveedores deja una compra por proveedor, todas o ninguna. Lo cargado queda como lo pedido,
-- para que editarlo a menos avise que llego incompleto.

create or replace function public.compras_cargar_varias(datos jsonb)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  una jsonb;
  la_compra uuid;
  ids uuid[] := '{}';
begin
  perform public.compras_exigir_admin();
  if jsonb_typeof(datos -> 'compras') is distinct from 'array'
     or jsonb_array_length(datos -> 'compras') = 0 then
    raise exception 'Agrega al menos un proveedor' using errcode = 'PU317';
  end if;
  for una in select value from jsonb_array_elements(datos -> 'compras') loop
    -- Sin pedido: la compra se carga entera al pedirla.
    la_compra := public.compras_recibir(una - 'compra_id');
    update public.renglones_de_compra r set cantidad_pedida = r.cantidad
     where r.compra_id = la_compra and r.cantidad_pedida is null;
    ids := ids || la_compra;
  end loop;
  return ids;
end;
$$;

revoke all on function public.compras_cargar_varias(jsonb) from public, anon;
grant execute on function public.compras_cargar_varias(jsonb) to authenticated;
