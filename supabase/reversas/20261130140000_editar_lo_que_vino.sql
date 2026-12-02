-- Reversa de 20261130140000_editar_lo_que_vino: lo que vino deja de editarse y Agregar que vino
-- vuelve a mandar lo que falta a otros cargos. Se pierden los nombres de las diferencias y la union
-- de lo que quedo por pagar aparte con su pago: esos por pagar quedan como cualquier otro.

drop function if exists public.compras_editar(jsonb);
drop function if exists public.compras_ajustar_lo_pagado(public.compras, uuid, bigint, jsonb);
drop function if exists public.compras_resolver_diferencia(public.gastos, uuid, bigint, jsonb);
drop function if exists public.compras_dejar_por_pagar(public.gastos, uuid, bigint, text);
drop function if exists public.compras_corregir_lo_pagado(public.gastos, bigint);
drop function if exists public.compras_copiar_renglones(uuid, uuid, jsonb);
drop function if exists public.compras_controlar_edicion(public.compras, jsonb);

create or replace function public.compras_desde_gasto(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_proveedor uuid := (datos ->> 'proveedor_id')::uuid;
  g public.gastos;
  la_compra uuid;
  suma bigint;
begin
  perform public.compras_exigir_admin();
  la_compra := public.compras_ya_cargada(el_local, datos);
  if la_compra is not null then
    return la_compra;
  end if;
  select ga.* into g from public.gastos ga
   where ga.id = (datos ->> 'gasto_id')::uuid and ga.local_id = el_local
     and not ga.anulado and ga.compra_id is null
     and ga.categoria_id in (public.compras_mercaderia(el_local),
                             public.compras_categoria(el_local, 'Sin clasificar'))
     and not exists (select 1 from public.gastos_por_pagar p
                      where p.id = ga.por_pagar_id and p.compra_id is not null);
  if not found then
    raise exception 'Ese gasto no se puede detallar' using errcode = 'PU312';
  end if;
  perform public.compras_controlar(el_local, el_proveedor, datos -> 'renglones');
  insert into public.compras (local_id, proveedor_id, estado, fecha, factura, gasto_id, clave)
  values (el_local, el_proveedor, 'recibida', g.fecha, nullif(trim(datos ->> 'factura'), ''), g.id,
          nullif(datos ->> 'clave', '')::uuid)
  returning id into la_compra;
  perform public.compras_cargar_renglones(el_local, la_compra, datos -> 'renglones');
  select coalesce(sum(r.subtotal_centavos), 0) into suma
    from public.renglones_de_compra r where r.compra_id = la_compra;
  if suma > g.monto_centavos then
    raise exception 'Los renglones pasan el monto del gasto' using errcode = 'PU307';
  end if;
  update public.compras set otros_cargos_centavos = g.monto_centavos - suma,
         total_centavos = g.monto_centavos
   where id = la_compra;
  update public.gastos set categoria_id = public.compras_mercaderia(el_local),
         proveedor_id = el_proveedor, compra_id = la_compra
   where id = g.id;
  return la_compra;
end;
$$;

drop index if exists public.gastos_por_pagar_diferencia_de;
alter table public.gastos_por_pagar drop column if exists diferencia_de;
alter table public.compras drop column if exists diferencia;
