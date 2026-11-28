-- Lo que encontro la verificacion de Costos (pedido 147, hallazgos 30 a 33): el contenido de una
-- forma con compras no cambia; la receta del producto recuerda si rinde en gramos o en unidades,
-- segun las formas que el producto vendia al guardarla; y editar una venta conserva el costo que
-- guardo cada renglon que sigue con el mismo producto y la misma forma.

-- 30. La compra se lee con el contenido de su forma: cambiarlo reescribiria lo ya comprado.
create or replace function public.formas_de_compra_reglas()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not exists (select 1 from public.insumos i
                  where i.id = new.insumo_id and i.local_id = new.local_id) then
    raise exception 'Ese insumo no esta disponible' using errcode = 'PI301';
  end if;
  if tg_op = 'INSERT' and not exists (select 1 from public.insumos i
                                       where i.id = new.insumo_id and i.activo) then
    raise exception 'Reactiva primero el insumo' using errcode = 'PI302';
  end if;
  if tg_op = 'UPDATE' and new.contenido is distinct from old.contenido
     and exists (select 1 from public.renglones_de_compra r where r.forma_de_compra_id = new.id) then
    raise exception 'Esa forma ya tiene compras: no cambia su contenido' using errcode = 'PI306';
  end if;
  return new;
end;
$function$;

-- 31 y 32. En que rinde la receta del producto: en gramos si el producto vende solo por peso,
-- en unidades si vende alguna forma por unidad; nulo si ninguna forma tiene medida en el Menu.
alter table public.recetas add column if not exists rinde_en_gramos boolean;

create or replace function public.recetas_rinde_en_gramos(el_producto uuid)
 returns boolean
 language sql
 stable
 set search_path to ''
as $function$
  select case when bool_or(pr.unidades is not null) then false
              when bool_or(pr.gramos is not null) then true end
    from public.productos p
    join public.presentaciones pr on pr.categoria_id = p.categoria_id and pr.activo
   where p.id = el_producto and not public.forma_apagada(p.id, pr.id);
$function$;
revoke all on function public.recetas_rinde_en_gramos(uuid) from public, anon, authenticated;

-- Se anota al guardarla (recetas_guardar siempre escribe el rinde), no cuando cambia el Menu:
-- asi una tanda cargada en gramos no pasa a leerse en unidades.
create or replace function public.recetas_anotar_rinde()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if new.presentacion_id is null then
    new.rinde_en_gramos := public.recetas_rinde_en_gramos(new.producto_id);
  else
    new.rinde_en_gramos := null;
  end if;
  return new;
end;
$function$;
revoke all on function public.recetas_anotar_rinde() from public, anon, authenticated;

drop trigger if exists anotar_rinde on public.recetas;
create trigger anotar_rinde before insert or update of rinde, desperdicio_porcentaje
  on public.recetas for each row execute function public.recetas_anotar_rinde();

-- Las recetas que ya estaban, con las formas que vende hoy cada producto.
update public.recetas r set rinde_en_gramos = public.recetas_rinde_en_gramos(r.producto_id)
 where r.presentacion_id is null;

-- La receta del producto vale para las formas de su misma medida: por unidad si rinde en
-- unidades, por peso si rinde en gramos. Sin anotar, la decide lo que vende hoy el producto.
create or replace function public.costos_de_productos_del_local(el_local uuid)
 returns table(producto_id uuid, presentacion_id uuid, costo_centavos bigint, estado text)
 language sql
 stable security definer
 set search_path to ''
as $function$
  with insumo_costo as (
    select c.insumo_id, c.costo_por_unidad from public.costo_de_insumos() c
  ), receta_costo as (
    select r.id, r.producto_id, r.presentacion_id, r.rinde_en_gramos,
           sum(rr.cantidad * ic.costo_por_unidad) * (1 + r.desperdicio_porcentaje / 100) / r.rinde
             as costo,
           bool_or(ic.costo_por_unidad is null) as falta
      from public.recetas r
      join public.renglones_de_receta rr on rr.receta_id = r.id and rr.activo
      left join insumo_costo ic on ic.insumo_id = rr.insumo_id
     where r.local_id = el_local and r.activo
     group by r.id
  )
  select p.id, pr.id,
         case when calculo.estado = 'ok' then round(calculo.valor)::bigint end,
         calculo.estado
    from public.productos p
    join public.presentaciones pr on pr.categoria_id = p.categoria_id and pr.activo
    left join receta_costo propia on propia.producto_id = p.id and propia.presentacion_id = pr.id
    left join receta_costo base on base.producto_id = p.id and base.presentacion_id is null
    left join public.costos_de_presentacion cp on cp.presentacion_id = pr.id
    cross join lateral (
      select coalesce(base.rinde_en_gramos, public.recetas_rinde_en_gramos(p.id), false)
               as en_gramos
    ) rinde
    cross join lateral (
      select case
               when pr.unidades is not null and not rinde.en_gramos then pr.unidades
               when pr.unidades is null and pr.gramos is not null and rinde.en_gramos then pr.gramos
             end as medida
    ) forma
    cross join lateral (
      select case
               when propia.id is not null then
                 case when propia.falta then 'insumo_sin_precio' else 'ok' end
               when base.id is null then 'sin_receta'
               when forma.medida is null then 'sin_unidades'
               when base.falta then 'insumo_sin_precio'
               else 'ok'
             end as estado,
             case
               when propia.id is not null then propia.costo + coalesce(cp.agregado_centavos, 0)
               else base.costo * forma.medida + coalesce(cp.agregado_centavos, 0)
             end as valor
    ) calculo
   where p.local_id = el_local and p.activo and not public.forma_apagada(p.id, pr.id);
$function$;

-- 33. Editar una venta vuelve a cargar sus renglones: los que siguen con el mismo producto y la
-- misma forma conservan el costo que guardaron. ventas_editar los deja anotados para el
-- disparador, solo durante la transaccion y atados a esa venta.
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
  return new;
end;
$function$;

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
revoke all on function public.ventas_costos_anteriores(uuid) from public, anon, authenticated;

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
  if not (public.es_caja_activa() or public.es_admin_activo()) then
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
