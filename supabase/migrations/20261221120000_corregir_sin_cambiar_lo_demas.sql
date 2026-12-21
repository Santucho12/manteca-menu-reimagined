-- Vender y Ventas (Santiago, 2026-12-21, pedido 239): corregir una venta no cambia lo que no se toco.
-- Cada renglon que ya estaba viaja con su id y conserva su nombre, su precio y el que tenia el menu.
-- El precio a mano vale tambien en lo surtido, y el descuento acepta hasta dos decimales.

alter table public.ventas drop constraint if exists ventas_descuento_porcentaje_check;
alter table public.ventas alter column descuento_porcentaje type numeric(5, 2);
alter table public.ventas add constraint ventas_descuento_porcentaje_check
  check (descuento_porcentaje is null or (descuento_porcentaje > 0 and descuento_porcentaje <= 100));

-- Lo que la venta tiene guardado, como lo necesita quien la corrige: precio_centavos es el que vale
-- sin el cambio a mano. Va sin el costo, que la caja no ve. Lo pesado dice sus gramos en el nombre.
create or replace function public.ventas_para_editar(la_venta uuid)
returns table (
  renglon_id uuid, producto_id uuid, presentacion_id uuid, categoria_id uuid, descripcion text,
  cantidad numeric, gramos integer, precio_centavos bigint, especial_centavos bigint,
  menu_centavos bigint, subtotal_centavos bigint, surtida boolean, compartido boolean,
  unidades integer, gramos_de_la_forma integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select x.id, x.producto_id, x.presentacion_id, x.categoria_id, x.descripcion, x.cantidad, x.gramos,
         case when x.precio_cambiado
              then coalesce(x.precio_menu_centavos, x.de_hoy, x.precio_unitario_centavos)
              else x.precio_unitario_centavos end,
         case when x.precio_cambiado then x.precio_unitario_centavos end,
         x.precio_menu_centavos, x.subtotal_centavos, x.surtida, x.compartido, x.unidades,
         case when x.gramos is null then null
              when round(x.gramos::numeric / x.gramos_de_hoy, 3) = x.cantidad then x.gramos_de_hoy
              else round(x.gramos / x.cantidad)::integer end
    from (
      select r.*, pre.categoria_id, pre.unidades, pre.gramos gramos_de_hoy,
             case when pre.gramos is not null or r.cantidad <> trunc(r.cantidad)
                  then coalesce(substring(r.descripcion from '\((\d+) g\)$')::integer,
                                round(r.cantidad * pre.gramos)::integer) end gramos,
             coalesce(propio.monto_centavos, comun.monto_centavos) de_hoy,
             propio.monto_centavos is null compartido
        from public.ventas v
        join public.renglones_de_venta r on r.venta_id = v.id
        join public.presentaciones pre on pre.id = r.presentacion_id
        left join public.precios propio
          on propio.presentacion_id = pre.id and propio.producto_id = r.producto_id and propio.activo
        left join public.precios comun
          on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
       where v.id = la_venta and v.local_id = public.local_del_usuario()
         and public.trabaja_en_el_local()
    ) x
   order by x.fecha_creacion, x.id
$$;

revoke all on function public.ventas_para_editar(uuid) from public, anon, authenticated;
grant execute on function public.ventas_para_editar(uuid) to authenticated;

-- Las que siguen reciben la venta que se corrige; en una venta nueva va null.
drop function if exists public.ventas_validar_mostrador(uuid, jsonb);
drop function if exists public.ventas_cuenta_del_mostrador(uuid, jsonb);
drop function if exists public.ventas_renglones_del_mostrador(uuid, jsonb);
drop function if exists public.ventas_tipo_del_mostrador(uuid, jsonb);

-- Un tipo de venta desactivado sigue valiendo en la venta que ya lo tenia.
create or replace function public.ventas_tipo_del_mostrador(el_local uuid, datos jsonb,
                                                            la_venta uuid default null)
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
   where c.id = (datos ->> 'canal_id')::uuid and c.local_id = el_local
     and (c.activo or c.id = (select v.canal_id from public.ventas v where v.id = la_venta));
  if el_tipo is null then
    raise exception 'Ese tipo de venta no esta disponible' using errcode = 'PV316';
  end if;
  return el_tipo;
end
$$;

-- Tres clases de renglon: un producto del menu, lo surtido y lo que la venta ya tenia, que sale de lo
-- guardado y no del menu. guardado_centavos viene solo si ese renglon quedo como estaba.
create or replace function public.ventas_renglones_del_mostrador(el_local uuid, datos jsonb,
                                                                 la_venta uuid default null)
returns table (
  orden bigint, producto_id uuid, presentacion_id uuid, categoria_id uuid, descripcion text,
  cantidad numeric, precio_centavos bigint, mandado_centavos bigint, unidades integer, gramos integer,
  compartido boolean, solo_centavos bigint, surtida boolean, precio_cambiado boolean,
  menu_centavos bigint, guardado_centavos bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with pedidos as (
    select r.orden, r.dato ? 'renglon_id' ya_estaba, (r.dato ->> 'renglon_id')::uuid renglon,
           coalesce((r.dato ->> 'surtida')::boolean, false) surtida,
           r.dato ->> 'producto_id' producto, (r.dato ->> 'presentacion_id')::uuid presentacion,
           (r.dato ->> 'cantidad')::numeric cantidad,
           coalesce((r.dato ->> 'gramos')::integer, 0) gramos,
           (r.dato ->> 'precio_centavos')::bigint mandado,
           (r.dato ->> 'precio_especial')::bigint especial
      from jsonb_array_elements(datos -> 'renglones') with ordinality as r (dato, orden)
  ), renglones as (
    select d.orden, p.id producto, pre.id presentacion, p.categoria_id categoria,
           p.nombre || ' · ' || pre.nombre nombre, d.cantidad, d.gramos, d.mandado, d.especial,
           coalesce(propio.monto_centavos, comun.monto_centavos) precio, pre.unidades,
           pre.gramos de_la_forma, propio.monto_centavos is null compartido, false surtida,
           null::bigint menu, null::bigint guardado
      from pedidos d
      join public.productos p on p.id = d.producto::uuid and p.local_id = el_local and p.activo
      join public.categorias c on c.id = p.categoria_id and c.activo
      join public.presentaciones pre
        on pre.id = d.presentacion and pre.categoria_id = p.categoria_id and pre.activo
      left join public.precios propio
        on propio.presentacion_id = pre.id and propio.producto_id = p.id and propio.activo
      left join public.precios comun
        on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
     where not d.ya_estaba and not d.surtida
       and coalesce(propio.monto_centavos, comun.monto_centavos) is not null
       and not public.forma_apagada(p.id, pre.id)
    union all
    select d.orden, null, pre.id, c.id, c.nombre || ' surtidas · ' || pre.nombre, d.cantidad, 0,
           d.mandado, d.especial, comun.monto_centavos, pre.unidades, null, true, true, null, null
      from pedidos d
      join public.presentaciones pre
        on pre.id = d.presentacion and pre.activo and pre.unidades is not null and pre.gramos is null
      join public.categorias c on c.id = pre.categoria_id and c.activo and c.local_id = el_local
      join public.precios comun
        on comun.presentacion_id = pre.id and comun.producto_id is null and comun.activo
     where not d.ya_estaba and d.surtida
    union all
    select d.orden, g.producto_id, g.presentacion_id, g.categoria_id,
           case when g.gramos is null then g.descripcion
                else regexp_replace(g.descripcion, ' \(\d+ g\)$', '') end,
           d.cantidad, d.gramos, d.mandado, d.especial, g.precio_centavos, g.unidades,
           g.gramos_de_la_forma, g.compartido, g.surtida, g.menu_centavos,
           case when d.especial is not distinct from g.especial_centavos
                 and case when g.gramos is null then d.cantidad = g.cantidad
                          else d.gramos = g.gramos end
                then g.subtotal_centavos end
      from pedidos d
      join public.ventas_para_editar(la_venta) g on g.renglon_id = d.renglon
  )
  select x.orden, x.producto, x.presentacion, x.categoria,
         x.nombre || case when x.de_la_forma is null then '' else ' (' || x.gramos || ' g)' end,
         case when x.de_la_forma is null then x.cantidad else x.gramos::numeric / x.de_la_forma end,
         coalesce(x.especial, x.precio), coalesce(x.especial, x.mandado), x.unidades,
         case when x.de_la_forma is null then null else x.gramos end,
         x.compartido and x.especial is null,
         case when x.de_la_forma is null then (x.cantidad * coalesce(x.especial, x.precio))::bigint
              else round(coalesce(x.especial, x.precio) * x.gramos::numeric / x.de_la_forma)::bigint end,
         x.surtida, x.especial is not null, x.menu, x.guardado
    from renglones x
$$;

-- La cuenta: lo que sale menos entre cada forma por su lado y todo junto por cantidad (docena, media
-- docena). Una categoria que quedo como estaba conserva lo que se cobro por ella.
create or replace function public.ventas_cuenta_del_mostrador(el_local uuid, datos jsonb,
                                                              la_venta uuid default null)
returns table (
  orden bigint, producto_id uuid, presentacion_id uuid, descripcion text, cantidad numeric,
  precio_centavos bigint, subtotal_centavos bigint, surtida boolean, precio_cambiado boolean,
  menu_centavos bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with renglones as materialized (
    select x.*, x.compartido and x.unidades is not null and x.gramos is null as junta
      from public.ventas_renglones_del_mostrador(el_local, datos, la_venta) x
  ), intactas as (
    select x.categoria_id from renglones x
     group by x.categoria_id
    having bool_and(x.guardado_centavos is not null)
       and count(*) = (select count(*) from public.renglones_de_venta r
                         join public.presentaciones pre on pre.id = r.presentacion_id
                        where r.venta_id = la_venta and pre.categoria_id = x.categoria_id)
  ), por_cantidad as (
    select x.categoria_id, max(x.orden) ultimo, sum(x.solo_centavos)::bigint antes,
           public.ventas_precio_en_paquetes(x.categoria_id, sum(x.cantidad * x.unidades)::bigint) ahora
      from renglones x
     where x.junta and not exists (select 1 from intactas i where i.categoria_id = x.categoria_id)
     group by x.categoria_id
  ), partes as (
    select x.orden, x.categoria_id, p.ahora, x.orden = p.ultimo as es_el_ultimo,
           (p.ahora * x.solo_centavos) / p.antes parte
      from renglones x
      join por_cantidad p on p.categoria_id = x.categoria_id and p.ahora < p.antes
     where x.junta
  ), repartidas as (
    select p.orden, p.parte + case when p.es_el_ultimo
             then p.ahora - sum(p.parte) over (partition by p.categoria_id) else 0 end subtotal
      from partes p
  )
  select x.orden, x.producto_id, x.presentacion_id, x.descripcion, x.cantidad, x.precio_centavos,
         (case when i.categoria_id is not null then x.guardado_centavos
               else coalesce(r.subtotal, x.solo_centavos) end)::bigint,
         x.surtida, x.precio_cambiado, x.menu_centavos
    from renglones x
    left join intactas i on i.categoria_id = x.categoria_id
    left join repartidas r on r.orden = x.orden
   order by x.orden
$$;

create or replace function public.ventas_validar_mostrador(el_local uuid, datos jsonb,
                                                           la_venta uuid default null)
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
  -- Cada edicion guarda los renglones de nuevo: un id que ya no esta es de una version anterior.
  if la_venta is not null
     and exists (select 1 from jsonb_array_elements(renglones) r
                  where r ? 'renglon_id'
                    and not exists (select 1 from public.renglones_de_venta g
                                     where g.venta_id = la_venta
                                       and g.id = (r ->> 'renglon_id')::uuid)) then
    raise exception 'La venta cambio mientras la editabas' using errcode = 'PV326';
  end if;
  if (select count(*) from public.ventas_renglones_del_mostrador(el_local, datos, la_venta))
     <> jsonb_array_length(renglones)
     or exists (select 1 from public.ventas_renglones_del_mostrador(el_local, datos, la_venta) x
                 where (x.gramos is null) = ((renglones -> (x.orden::int - 1)) ? 'gramos')) then
    raise exception 'Ese producto no esta disponible' using errcode = 'PV304';
  end if;
  select x.descripcion into cambiado
    from public.ventas_renglones_del_mostrador(el_local, datos, la_venta) x
   where x.precio_centavos <> x.mandado_centavos limit 1;
  if cambiado is not null then
    raise exception 'Cambio el precio de %', cambiado using errcode = 'PV310';
  end if;
  select sum(x.subtotal_centavos)::bigint into lo_que_suma
    from public.ventas_cuenta_del_mostrador(el_local, datos, la_venta) x;
  el_total := lo_que_suma - public.ventas_descuento_del_mostrador(lo_que_suma, datos);
  if el_total = 0 then
    raise exception 'El descuento no es valido' using errcode = 'PV320';
  end if;
  perform public.ventas_validar_pagos_del_mostrador(datos, el_total);
  return el_total;
end
$$;

revoke all on function public.ventas_tipo_del_mostrador(uuid, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.ventas_renglones_del_mostrador(uuid, jsonb, uuid)
  from public, anon, authenticated;
revoke all on function public.ventas_cuenta_del_mostrador(uuid, jsonb, uuid)
  from public, anon, authenticated;
revoke all on function public.ventas_validar_mostrador(uuid, jsonb, uuid) from public, anon, authenticated;

-- El precio que tenia el menu se conserva en lo que ya estaba; en lo nuevo lo pone el disparador.
create or replace function public.ventas_poner_renglones(la_venta uuid, el_local uuid, datos jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.renglones_de_venta (local_id, venta_id, producto_id, presentacion_id, descripcion,
                                         cantidad, precio_unitario_centavos, subtotal_centavos, surtida,
                                         precio_cambiado, precio_menu_centavos)
  select el_local, la_venta, x.producto_id, x.presentacion_id, x.descripcion, x.cantidad,
         x.precio_centavos, x.subtotal_centavos, x.surtida, x.precio_cambiado, x.menu_centavos
    from public.ventas_cuenta_del_mostrador(el_local, datos, la_venta) x
   order by x.orden
$$;

-- Tambien lo surtido guarda el precio que tenia el menu: es el comun de su forma.
create or replace function public.ventas_anotar_precio_del_menu()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.precio_menu_centavos is null and new.presentacion_id is not null
     and (new.producto_id is not null or new.surtida) then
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

-- El costo que la venta ya tenia, tambien el de lo surtido, que no lleva producto.
create or replace function public.ventas_costos_anteriores(la_venta uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('venta', la_venta, 'costos', coalesce(jsonb_object_agg(
           coalesce(r.producto_id::text, 'surtida') || '|' || r.presentacion_id::text,
           r.costo_unitario_centavos), '{}'))
    from public.renglones_de_venta r
   where r.venta_id = la_venta and (r.producto_id is not null or r.surtida)
     and r.costo_unitario_centavos is not null;
$$;

create or replace function public.renglones_de_venta_costo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  anteriores jsonb := nullif(current_setting('manteca.costos_de_la_venta', true), '')::jsonb;
begin
  if new.costo_unitario_centavos is null and anteriores ->> 'venta' = new.venta_id::text then
    new.costo_unitario_centavos :=
      (anteriores -> 'costos' ->> (coalesce(new.producto_id::text, 'surtida') || '|'
                                   || new.presentacion_id::text))::bigint;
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
$$;

-- El porcentaje y los montos en pesos aceptan hasta dos decimales.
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
  if coalesce(d ->> 'tipo', '') not in ('porcentaje', 'monto', 'total') or valor is null or valor <= 0
     or valor <> round(valor, 2) or (d ->> 'tipo' = 'porcentaje' and valor > 100)
     or char_length(trim(coalesce(d ->> 'motivo', ''))) not between 3 and 300 then
    raise exception 'El descuento no es valido' using errcode = 'PV320';
  end if;
  return case d ->> 'tipo'
    when 'porcentaje' then round(lo_que_suma * valor / 100)::bigint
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
                                     then (datos -> 'descuento' ->> 'valor')::numeric end,
         motivo_precio = case when exists (select 1 from public.renglones_de_venta r
                                            where r.venta_id = la_venta and r.precio_cambiado)
                              then nullif(trim(coalesce(datos ->> 'motivo_precio', '')), '') end
   where id = la_venta and local_id = el_local;
end
$$;

-- Los renglones de antes se sacan despues de poner los nuevos, que salen de ellos.
create or replace function public.ventas_editar(la_venta uuid, datos jsonb, el_motivo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  v public.ventas;
  antes jsonb;
  el_tipo uuid;
  el_total bigint;
  los_de_antes uuid[];
begin
  if not (public.es_caja_activa() or public.es_encargado_o_admin()) then
    raise exception 'No tenes permiso para editar ventas' using errcode = '42501';
  end if;
  select * into v from public.ventas x where x.id = la_venta and x.local_id = el_local for update;
  perform public.ventas_controlar_edicion(v, el_motivo);
  antes := public.ventas_como_esta(la_venta);
  el_tipo := public.ventas_tipo_del_mostrador(el_local, datos, la_venta);
  el_total := public.ventas_validar_mostrador(el_local, datos, la_venta);
  los_de_antes := array(select r.id from public.renglones_de_venta r where r.venta_id = la_venta);
  perform set_config('manteca.costos_de_la_venta',
                     public.ventas_costos_anteriores(la_venta)::text, true);
  perform public.ventas_poner_renglones(la_venta, el_local, datos);
  perform set_config('manteca.costos_de_la_venta', '', true);
  delete from public.renglones_de_venta where id = any (los_de_antes);
  delete from public.pagos_de_venta where venta_id = la_venta;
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
$$;
