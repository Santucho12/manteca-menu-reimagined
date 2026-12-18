-- Facturas surtidas (Santiago, 2026-12-17, pedido 226): en el mostrador se cobra la cantidad sin
-- saber cuáles. El renglón surtido no tiene producto: su costo es el promedio del costo de esa
-- forma de venta (Docena, Media, Unidad) en los productos de la categoría que tienen costo. Los que
-- no tienen receta no cuentan; si ninguno tiene, queda sin costo, como un producto sin receta.
create or replace function public.renglones_de_venta_costo()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  anteriores jsonb := nullif(current_setting('manteca.costos_de_la_venta', true), '')::jsonb;
begin
  if new.costo_unitario_centavos is null and anteriores ->> 'venta' = new.venta_id::text then
    new.costo_unitario_centavos :=
      (anteriores -> 'costos' ->> (new.producto_id::text || '|' || new.presentacion_id::text))::bigint;
  end if;
  if new.costo_unitario_centavos is null and new.producto_id is not null
     and new.presentacion_id is not null then
    select c.costo_centavos into new.costo_unitario_centavos
      from public.costos_de_productos_del_local(new.local_id) c
     where c.producto_id = new.producto_id and c.presentacion_id = new.presentacion_id
       and c.estado = 'ok';
  end if;
  if new.costo_unitario_centavos is null and new.producto_id is null and new.surtida
     and new.presentacion_id is not null then
    select round(avg(c.costo_centavos))::bigint into new.costo_unitario_centavos
      from public.costos_de_productos_del_local(new.local_id) c
     where c.presentacion_id = new.presentacion_id and c.estado = 'ok';
  end if;
  return new;
end;
$function$;
