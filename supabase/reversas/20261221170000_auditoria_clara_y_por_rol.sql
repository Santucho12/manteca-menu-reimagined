-- Reversa: un alta y sus cambios vuelven a ir por separado, lo vendido vuelve a guardar su costo y el
-- encargado vuelve a leer las cuentas y los recargos. Los costos ya sacados no se recuperan.

create or replace function public.auditar()
returns trigger language plpgsql security definer set search_path to '' as $$
declare
  ignoradas text[] := array_append(tg_argv, 'fecha_actualizacion');
  fila jsonb := to_jsonb(new);
  autor uuid := coalesce(
    (select auth.uid()),
    nullif(current_setting('manteca.usuario', true), '')::uuid
  );
  antes jsonb;
  despues jsonb;
  accion text;
begin
  if coalesce(current_setting('manteca.importando_excel', true), '') = 'si'
     and tg_table_name in ('ventas', 'pagos_de_venta') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    despues := fila - ignoradas;
    accion := 'alta';
  else
    select jsonb_object_agg(n.key, o.value), jsonb_object_agg(n.key, n.value)
      into antes, despues
      from jsonb_each(fila) n
      join jsonb_each(to_jsonb(old)) o on o.key = n.key
     where n.value is distinct from o.value
       and not (n.key = any (ignoradas));
    if antes is null then
      return new;
    end if;
    accion := case
      when despues ? 'anulado' and (despues ->> 'anulado')::boolean then 'anulacion'
      when despues ? 'activo' and not (despues ->> 'activo')::boolean then 'desactivacion'
      when despues ? 'activo' then 'reactivacion'
      else 'cambio'
    end;
  end if;
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, antes, despues, motivo)
  values (
    coalesce(fila ->> 'local_id', case when tg_table_name = 'locales' then fila ->> 'id' end)::uuid,
    autor,
    tg_table_name,
    fila ->> 'id',
    accion,
    antes,
    despues,
    case when accion = 'anulacion' then fila ->> 'motivo_anulacion' end
  );
  return new;
end
$$;

drop trigger if exists auditar on public.renglones_de_venta;
create trigger auditar after insert or update on public.renglones_de_venta
  for each row execute function public.auditar();

alter policy "auditoria: el encargado o admin ve la de su local" on public.auditoria
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));

alter policy "configuracion_de_costos: el admin activo ve lo de su local"
  on public.configuracion_de_costos
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "configuracion_de_costos: el admin activo ve lo de su local"
  on public.configuracion_de_costos
  rename to "configuracion_de_costos: el encargado o admin ve lo de su local";
