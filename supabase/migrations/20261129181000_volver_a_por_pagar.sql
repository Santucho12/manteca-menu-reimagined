-- Lo quitado con "No se paga" vuelve a por pagar (Santiago, 2026-11-29, pedido 172): el pago
-- de un fijo quitado por error no se podia volver a cargar como fijo. Solo el admin, y no lo de
-- una compra, que se vuelve a cargar con lo que vino.
create or replace function public.reglas_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fijo public.gastos_recurrentes;
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if tg_op = 'UPDATE' then
    if old.anulado then
      -- Lo quitado vuelve a por pagar solo con gastos_volver_a_por_pagar (pedido 172).
      if coalesce(current_setting('manteca.volviendo_a_por_pagar', true), '') = 'si'
         and not new.anulado then
        return new;
      end if;
      raise exception 'Lo anulado no se cambia' using errcode = 'PG204';
    end if;
    if old.compra_id is not null
       and (new.anulado or new.monto_centavos <> old.monto_centavos)
       and coalesce(current_setting('manteca.desde_compras', true), '') <> 'si' then
      raise exception 'Es lo por pagar de una compra: se anula la compra' using errcode = 'PG212';
    end if;
    if new.anulado then
      if coalesce(trim(new.motivo_anulacion), '') = '' then
        raise exception 'Escribi el motivo de la anulacion' using errcode = 'PG205';
      end if;
      if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
        raise exception 'Ya esta pagado: se anula el pago' using errcode = 'PG210';
      end if;
      new.anulado_por := (select auth.uid());
      new.fecha_anulacion := now();
    end if;
    return new;
  end if;
  if new.recurrente_id is null then
    if new.medio_de_pago is not null then
      perform public.gastos_exigir_medio(new.medio_de_pago::text, null);
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, null);
    return new;
  end if;
  select * into fijo from public.gastos_recurrentes r
   where r.id = new.recurrente_id and r.local_id = new.local_id;
  if not found or ((select auth.uid()) is not null and not (
       fijo.activo and new.vencimiento > hoy
       and new.vencimiento >= coalesce(fijo.generar_desde, fijo.primer_vencimiento)
       and public.es_vencimiento_del_fijo(fijo.primer_vencimiento, fijo.frecuencia,
                                          new.vencimiento))) then
    raise exception 'Esa fecha no es un proximo pago del fijo' using errcode = 'PG211';
  end if;
  new.categoria_id := fijo.categoria_id;
  new.proveedor_id := fijo.proveedor_id;
  new.descripcion := fijo.descripcion;
  new.monto_centavos := fijo.monto_centavos;
  new.medio_de_pago := fijo.medio_de_pago;
  return new;
end
$$;

create or replace function public.gastos_volver_a_por_pagar(el_por_pagar uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  fila public.gastos_por_pagar;
begin
  if not public.es_admin_activo() then
    raise exception 'No tenes permiso para cambiar los gastos' using errcode = '42501';
  end if;
  select * into fila from public.gastos_por_pagar p
   where p.id = el_por_pagar and p.local_id = public.local_del_usuario();
  if not found or not fila.anulado then
    raise exception 'Eso no esta quitado' using errcode = 'PG214';
  end if;
  if fila.compra_id is not null then
    raise exception 'Lo de una compra se vuelve a cargar con lo que vino' using errcode = 'PG215';
  end if;
  perform set_config('manteca.volviendo_a_por_pagar', 'si', true);
  update public.gastos_por_pagar
     set anulado = false, motivo_anulacion = null, anulado_por = null, fecha_anulacion = null
   where id = el_por_pagar;
  perform set_config('manteca.volviendo_a_por_pagar', '', true);
end
$$;

revoke all on function public.gastos_volver_a_por_pagar(uuid) from public, anon;
grant execute on function public.gastos_volver_a_por_pagar(uuid) to authenticated;
