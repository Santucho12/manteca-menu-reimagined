-- Lo anotado en la caja sin internet se manda despues (pedido 248): trae la hora en que se
-- anoto y queda en el turno de esa hora. Una hora futura cuenta como ahora; una de hace mas de un
-- dia no entra (va en el cierre de ese turno).

create or replace function public.caja_anotar_movimiento(datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  el_local uuid := public.local_del_usuario();
  el_tipo text := datos ->> 'tipo';
  el_monto bigint := (datos ->> 'monto_centavos')::bigint;
  el_detalle text := trim(coalesce(datos ->> 'detalle', ''));
  el_momento timestamptz := least(coalesce((datos ->> 'anotado_en')::timestamptz, now()), now());
  e record;
  la_fecha date;
  el_turno smallint;
  nuevo uuid;
begin
  if not (public.es_caja_activa() or public.es_admin_activo()) then
    raise exception 'No tenes permiso para anotar movimientos' using errcode = '42501';
  end if;
  if el_tipo is null or el_tipo not in ('retiro', 'ingreso', 'gasto') then
    raise exception 'Tipo de movimiento invalido' using errcode = '22023';
  end if;
  if coalesce(el_monto, 0) <= 0 then
    raise exception 'El monto debe ser mayor que cero' using errcode = '22023';
  end if;
  if el_detalle = '' then
    raise exception 'Escribi el detalle' using errcode = '22023';
  end if;
  if el_momento < now() - interval '24 hours' then
    raise exception 'Se anoto hace mas de un dia' using errcode = 'PC321';
  end if;
  select * into e from public.caja_estado_del_turno(el_momento);
  if e.motivo = 'cerrada' then
    raise exception 'La caja de hoy ya cerro' using errcode = 'PC313';
  end if;
  -- Mientras se posterga el cierre, lo anotado queda en el turno que se esta por cerrar.
  la_fecha := case when e.postergado_hasta is not null then e.fecha_trabada else e.fecha end;
  el_turno := case when e.postergado_hasta is not null then e.turno_trabado else e.turno end;
  if public.caja_turno_con_cierre(el_local, la_fecha, el_turno) then
    raise exception 'La caja de este turno ya cerro' using errcode = 'PC313';
  end if;
  if el_tipo = 'gasto' then
    perform public.caja_exigir_categoria(el_local, (datos ->> 'categoria_id')::uuid);
    insert into public.gastos (local_id, fecha, turno, categoria_id, monto_centavos, descripcion,
                               medio_de_pago, anotado_en_el_turno)
    values (el_local, la_fecha, el_turno, (datos ->> 'categoria_id')::uuid, el_monto, el_detalle,
            'efectivo_caja', true)
    returning id into nuevo;
  else
    insert into public.movimientos_de_caja (local_id, fecha, turno, tipo, monto_centavos, detalle)
    values (el_local, la_fecha, el_turno, el_tipo, el_monto, el_detalle)
    returning id into nuevo;
  end if;
  return nuevo;
end
$$;

