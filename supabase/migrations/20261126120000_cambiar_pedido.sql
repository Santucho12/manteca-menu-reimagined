-- Cambiar un pedido sin recibir (Santiago, 2026-11-26, pedido 124): se anula el anterior y se
-- crea el nuevo en una sola transaccion. Nada se borra. El nuevo conserva la fecha del
-- anterior, para que el aviso de pedido atrasado no vuelva a empezar.

create or replace function public.compras_cambiar_pedido(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  anterior public.compras;
  la_nueva uuid;
begin
  perform public.compras_exigir_admin();
  -- La misma carga mandada dos veces devuelve lo ya creado.
  la_nueva := public.compras_ya_cargada(el_local, datos);
  if la_nueva is not null then
    return la_nueva;
  end if;
  select * into anterior from public.compras
   where id = (datos ->> 'pedido_id')::uuid and local_id = el_local
     and proveedor_id = (datos ->> 'proveedor_id')::uuid
     and estado = 'pedida' and not anulado
     for update;
  if not found then
    raise exception 'Ese pedido ya se recibio o se anulo' using errcode = 'PU306';
  end if;
  la_nueva := public.compras_pedir(datos);
  perform public.compras_anular(anterior.id, 'Se cambió el pedido');
  update public.compras set fecha_creacion = anterior.fecha_creacion where id = la_nueva;
  return la_nueva;
end;
$$;

revoke all on function public.compras_cambiar_pedido(jsonb) from public, anon;
grant execute on function public.compras_cambiar_pedido(jsonb) to authenticated;
