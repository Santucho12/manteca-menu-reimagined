-- Vuelve atras 20261221120000_corregir_sin_cambiar_lo_demas (pedido 239): editar una venta la vuelve
-- a cobrar al precio de hoy, lo surtido no acepta precio a mano y el descuento va sin decimales. Los
-- porcentajes con decimales que se hayan guardado se redondean.

drop function if exists public.ventas_validar_mostrador(uuid, jsonb, uuid);
drop function if exists public.ventas_cuenta_del_mostrador(uuid, jsonb, uuid);
drop function if exists public.ventas_renglones_del_mostrador(uuid, jsonb, uuid);
drop function if exists public.ventas_tipo_del_mostrador(uuid, jsonb, uuid);
drop function if exists public.ventas_para_editar(uuid);

alter table public.ventas drop constraint if exists ventas_descuento_porcentaje_check;
alter table public.ventas alter column descuento_porcentaje type integer
  using greatest(1, round(descuento_porcentaje))::integer;
alter table public.ventas add constraint ventas_descuento_porcentaje_check
  check (descuento_porcentaje is null or descuento_porcentaje between 1 and 100);

create or replace function public.ventas_tipo_del_mostrador(el_local uuid, datos jsonb)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  el_tipo uuid;
begin
  if datos ->> 'canal_id' is null then
    select c.id into el_tipo from public.canales_de_venta c where c.local_id = el_local and c.de_sistema;
    return el_tipo;
  end if;
  select c.id into el_tipo from public.canales_de_venta c
   where c.id = (datos ->> 'canal_id')::uuid and c.local_id = el_local and c.activo;
  if el_tipo is null then
    raise exception 'Ese tipo de venta no esta disponible' using errcode = 'PV316';
  end if;
  return el_tipo;
end
$$;

create or replace function public.ventas_renglones_del_mostrador(el_local uuid, datos jsonb)
returns table (
  orden bigint, producto_id uuid, presentacion_id uuid, categoria_id uuid, descripcion text,
  cantidad numeric, precio_centavos bigint, mandado_centavos bigint, unidades integer,
  gramos integer, compartido boolean, solo_centavos bigint, surtida boolean,
  precio_cambiado boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select x.orden, x.producto_id, x.presentacion_id, x.categoria_id, x.descripcion, x.cantidad,
         coalesce(x.especial, x.del_menu),
         case when x.especial is null then x.mandado else x.especial end,
         x.unidades, x.gramos, x.compartido and x.especial is null,
         case when x.gramos_forma is null then (x.cantidad * coalesce(x.especial, x.del_menu))::bigint
              else round(coalesce(x.especial, x.del_menu) * x.gramos::numeric / x.gramos_forma)::bigint end,
         false, x.especial is not null
    from (
      select r.orden, p.id producto_id, pre.id presentacion_id, p.categoria_id,
             p.nombre || ' · ' || pre.nombre
               || case when pre.gramos is null then '' else ' (' || (r.dato ->> 'gramos') || ' g)' end descripcion,
             case when pre.gramos is null then (r.dato ->> 'cantidad')::numeric
                  else (r.dato ->> 'gramos')::numeric / pre.gramos end cantidad,
             coalesce(propio.monto_centavos, comun.monto_centavos) del_menu,
             (r.dato ->> 'precio_centavos')::bigint mandado,
             (r.dato ->> 'precio_especial')::bigint especial,
             pre.unidades, pre.gramos gramos_forma,
             case when pre.gramos is null then null else (r.dato ->> 'gramos')::integer end gramos,
             propio.monto_centavos is null compartido
        from jsonb_array_elements(datos -> 'renglones') with ordinality as r (dato, orden)
        join public.productos p
          on p.id = (r.dato ->> 'producto_id')::uuid and p.local_id = el_local and p.activo
        join public.categorias c on c.id = p.categoria_id and c.activo
        join public.presentaciones pre
          on pre.id = (r.dato ->> 'presentacion_id')::uuid and pre.categoria_id = p.categoria_id and pre.activo
        left join public.precios propio
          on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
        left join public.precios comun
          on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
       where not coalesce((r.dato ->> 'surtida')::boolean, false)
         and coalesce(propio.monto_centavos, comun.monto_centavos) is not null
         and not public.forma_apagada(p.id, pre.id)
    ) x
  union all
  select r.orden, null, pre.id, c.id, c.nombre || ' surtidas · ' || pre.nombre,
         (r.dato ->> 'cantidad')::numeric, comun.monto_centavos, (r.dato ->> 'precio_centavos')::bigint,
         pre.unidades, null, true, ((r.dato ->> 'cantidad')::numeric * comun.monto_centavos)::bigint, true, false
    from jsonb_array_elements(datos -> 'renglones') with ordinality as r (dato, orden)
    join public.presentaciones pre
      on pre.id = (r.dato ->> 'presentacion_id')::uuid and pre.activo and pre.unidades is not null
         and pre.gramos is null
    join public.categorias c on c.id = pre.categoria_id and c.activo and c.local_id = el_local
    join public.precios comun
      on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
   where coalesce((r.dato ->> 'surtida')::boolean, false)
$$;

create function public.ventas_cuenta_del_mostrador(el_local uuid, datos jsonb)
returns table (
  orden bigint, producto_id uuid, presentacion_id uuid, descripcion text, cantidad numeric,
  precio_centavos bigint, subtotal_centavos bigint, surtida boolean, precio_cambiado boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  subtotales jsonb := '{}';
  la_categoria uuid;
  antes bigint;
  ahora bigint;
  acumulado bigint;
  ultimo bigint;
  r record;
begin
  for r in select x.orden, x.solo_centavos from public.ventas_renglones_del_mostrador(el_local, datos) x loop
    subtotales := subtotales || jsonb_build_object(r.orden::text, r.solo_centavos);
  end loop;
  for la_categoria in
    select distinct x.categoria_id from public.ventas_renglones_del_mostrador(el_local, datos) x
     where x.compartido and x.unidades is not null and x.gramos is null
  loop
    select public.ventas_precio_en_paquetes(la_categoria, sum(x.cantidad * x.unidades)::bigint),
           sum(x.solo_centavos)
      into ahora, antes
      from public.ventas_renglones_del_mostrador(el_local, datos) x
     where x.categoria_id = la_categoria and x.compartido and x.unidades is not null and x.gramos is null;
    continue when ahora is null or ahora >= antes;
    acumulado := 0;
    for r in
      select x.orden, x.solo_centavos from public.ventas_renglones_del_mostrador(el_local, datos) x
       where x.categoria_id = la_categoria and x.compartido and x.unidades is not null and x.gramos is null
       order by x.orden
    loop
      subtotales := subtotales || jsonb_build_object(r.orden::text, (ahora * r.solo_centavos) / antes);
      acumulado := acumulado + (ahora * r.solo_centavos) / antes;
      ultimo := r.orden;
    end loop;
    subtotales := subtotales || jsonb_build_object(
      ultimo::text, (subtotales ->> ultimo::text)::bigint + ahora - acumulado);
  end loop;
  return query
  select x.orden, x.producto_id, x.presentacion_id, x.descripcion, x.cantidad, x.precio_centavos,
         (subtotales ->> x.orden::text)::bigint, x.surtida, x.precio_cambiado
    from public.ventas_renglones_del_mostrador(el_local, datos) x
   order by x.orden;
end
$$;

create or replace function public.ventas_validar_mostrador(el_local uuid, datos jsonb)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  renglones jsonb := coalesce(datos -> 'renglones', '[]');
  cambiado text;
  lo_que_suma bigint;
  el_total bigint;
begin
  if jsonb_array_length(renglones) = 0 then
    raise exception 'La venta no tiene productos' using errcode = 'PV302';
  end if;
  if exists (select 1 from jsonb_array_elements(renglones) r
              where case when r ? 'gramos'
                         then (r ->> 'gramos')::numeric < 1 or (r ->> 'gramos')::numeric > 99999
                              or (r ->> 'gramos')::numeric <> trunc((r ->> 'gramos')::numeric)
                         else (r ->> 'cantidad')::numeric < 1
                              or (r ->> 'cantidad')::numeric <> trunc((r ->> 'cantidad')::numeric) end) then
    raise exception 'La cantidad es un entero desde 1' using errcode = 'PV313';
  end if;
  perform public.ventas_validar_precios_a_mano(datos);
  if (select count(*) from public.ventas_renglones_del_mostrador(el_local, datos))
     <> jsonb_array_length(renglones)
     or exists (select 1 from public.ventas_renglones_del_mostrador(el_local, datos) x
                 where (x.gramos is null) = ((renglones -> (x.orden::int - 1)) ? 'gramos')) then
    raise exception 'Ese producto no esta disponible' using errcode = 'PV304';
  end if;
  select x.descripcion into cambiado from public.ventas_renglones_del_mostrador(el_local, datos) x
   where x.precio_centavos <> x.mandado_centavos limit 1;
  if cambiado is not null then
    raise exception 'Cambio el precio de %', cambiado using errcode = 'PV310';
  end if;
  select sum(x.subtotal_centavos)::bigint into lo_que_suma
    from public.ventas_cuenta_del_mostrador(el_local, datos) x;
  el_total := lo_que_suma - public.ventas_descuento_del_mostrador(lo_que_suma, datos);
  if el_total = 0 then
    raise exception 'El descuento no es valido' using errcode = 'PV320';
  end if;
  perform public.ventas_validar_pagos_del_mostrador(datos, el_total);
  return el_total;
end
$$;

revoke all on function public.ventas_tipo_del_mostrador(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.ventas_renglones_del_mostrador(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.ventas_cuenta_del_mostrador(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.ventas_validar_mostrador(uuid, jsonb) from public, anon, authenticated;

create or replace function public.ventas_poner_renglones(la_venta uuid, el_local uuid, datos jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos, surtida,
                                         precio_cambiado)
  select el_local, la_venta, x.producto_id, x.presentacion_id, x.descripcion, x.cantidad,
         x.precio_centavos, x.subtotal_centavos, x.surtida, x.precio_cambiado
    from public.ventas_cuenta_del_mostrador(el_local, datos) x
   order by x.orden
$$;

create or replace function public.ventas_descuento_del_mostrador(lo_que_suma bigint, datos jsonb)
returns bigint
language plpgsql
immutable
set search_path = ''
as $$
declare
  d jsonb := datos -> 'descuento';
  valor numeric;
begin
  if d is null or jsonb_typeof(d) = 'null' then
    return 0;
  end if;
  valor := (d ->> 'valor')::numeric;
  if d ->> 'tipo' not in ('porcentaje', 'monto', 'total') or valor is null or valor <= 0
     or valor <> trunc(valor)
     or char_length(trim(coalesce(d ->> 'motivo', ''))) not between 3 and 300 then
    raise exception 'El descuento no es valido' using errcode = 'PV320';
  end if;
  return case d ->> 'tipo'
    when 'porcentaje' then least(lo_que_suma, round(lo_que_suma * valor / 100)::bigint)
    when 'monto' then least(lo_que_suma, (valor * 100)::bigint)
    else greatest(0, lo_que_suma - (valor * 100)::bigint) end;
end
$$;

create or replace function public.ventas_anotar_descuento(la_venta uuid, el_local uuid, datos jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  lo_que_suma bigint;
begin
  select sum(r.subtotal_centavos)::bigint into lo_que_suma
    from public.renglones_de_venta r where r.venta_id = la_venta;
  update public.ventas
     set descuento_centavos = public.ventas_descuento_del_mostrador(lo_que_suma, datos),
         motivo_descuento = nullif(trim(coalesce(datos -> 'descuento' ->> 'motivo', '')), ''),
         descuento_tipo = datos -> 'descuento' ->> 'tipo',
         descuento_porcentaje = case when datos -> 'descuento' ->> 'tipo' = 'porcentaje'
                                     then least(100, (datos -> 'descuento' ->> 'valor')::integer) end,
         motivo_precio = case when exists (select 1 from public.renglones_de_venta r
                                            where r.venta_id = la_venta and r.precio_cambiado)
                              then nullif(trim(coalesce(datos ->> 'motivo_precio', '')), '') end
   where id = la_venta and local_id = el_local;
end
$$;

create or replace function public.ventas_anotar_precio_del_menu()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.precio_menu_centavos is null and new.producto_id is not null
     and new.presentacion_id is not null then
    select coalesce(propio.monto_centavos, comun.monto_centavos)
      into new.precio_menu_centavos
      from public.presentaciones pre
      left join public.precios propio
        on propio.presentacion_id = pre.id and propio.producto_id = new.producto_id and propio.activo
      left join public.precios comun
        on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
     where pre.id = new.presentacion_id;
  end if;
  return new;
end
$$;

create or replace function public.ventas_costos_anteriores(la_venta uuid)
 returns jsonb
 language sql
 stable
 set search_path to ''
as $function$
  select jsonb_build_object('venta', la_venta, 'costos', coalesce(jsonb_object_agg(
           r.producto_id::text || '|' || r.presentacion_id::text, r.costo_unitario_centavos), '{}'))
    from public.renglones_de_venta r
   where r.venta_id = la_venta and r.producto_id is not null
     and r.costo_unitario_centavos is not null;
$function$;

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

create or replace function public.ventas_editar(la_venta uuid, datos jsonb, el_motivo text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  el_local uuid := public.local_del_usuario();
  v public.ventas;
  antes jsonb;
  el_tipo uuid;
  el_total bigint;
begin
  if not (public.es_caja_activa() or public.es_encargado_o_admin()) then
    raise exception 'No tenes permiso para editar ventas' using errcode = '42501';
  end if;
  select * into v from public.ventas x where x.id = la_venta and x.local_id = el_local for update;
  perform public.ventas_controlar_edicion(v, el_motivo);
  antes := public.ventas_como_esta(la_venta);
  el_tipo := public.ventas_tipo_del_mostrador(el_local, datos);
  el_total := public.ventas_validar_mostrador(el_local, datos);
  perform set_config('manteca.costos_de_la_venta',
                     public.ventas_costos_anteriores(la_venta)::text, true);
  delete from public.pagos_de_venta where venta_id = la_venta;
  delete from public.renglones_de_venta where venta_id = la_venta;
  perform public.ventas_poner_renglones(la_venta, el_local, datos);
  perform set_config('manteca.costos_de_la_venta', '', true);
  insert into public.pagos_de_venta (local_id, venta_id, medio, monto_centavos)
  select el_local, la_venta, (p ->> 'medio')::public.medio_de_caja, (p ->> 'monto_centavos')::bigint
    from jsonb_array_elements(datos -> 'pagos') p;
  update public.ventas
     set total_centavos = el_total, canal_id = el_tipo, editada = true,
         motivo_edicion = trim(el_motivo), editada_por = auth.uid(), fecha_edicion = now()
   where id = la_venta;
  perform public.ventas_anotar_descuento(la_venta, el_local, datos);
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues, motivo)
  values (el_local, auth.uid(), 'ventas', la_venta::text, 'cambio', antes,
          public.ventas_como_esta(la_venta), trim(el_motivo));
  return jsonb_build_object('id', la_venta, 'total_centavos', el_total);
end
$function$;
