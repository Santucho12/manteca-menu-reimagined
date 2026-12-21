-- Una venta cobrada sin conexion que la base rechazo se puede descartar (pedido 239): no llega a
-- ventas, pero deja registro en Auditoria con quien, que llevaba, cuanto era y por que.
create or replace function public.ventas_descartar_sin_mandar(datos jsonb, el_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  motivo_limpio text := trim(coalesce(el_motivo, ''));
begin
  if not public.trabaja_en_el_local() then
    raise exception 'No tenes permiso para descartar ventas' using errcode = '42501';
  end if;
  if char_length(motivo_limpio) not between 3 and 300 then
    raise exception 'Falta el motivo' using errcode = 'PV319';
  end if;
  insert into public.auditoria (local_id, usuario_id, tabla, registro_id, accion, despues, motivo)
  values (
    public.local_del_usuario(),
    (select auth.uid()),
    'ventas_sin_mandar',
    (datos ->> 'clave')::uuid::text,
    'anulacion',
    jsonb_strip_nulls(jsonb_build_object(
      'total_centavos', (datos ->> 'total_centavos')::bigint,
      'descripcion', left(datos ->> 'detalle', 500),
      'cobrada_en', (datos ->> 'cobrada_en')::timestamptz,
      'cobrada_por', left(datos ->> 'cobrada_por', 200)
    )),
    motivo_limpio
  );
end
$$;

revoke all on function public.ventas_descartar_sin_mandar(jsonb, text) from public, anon;
grant execute on function public.ventas_descartar_sin_mandar(jsonb, text) to authenticated;
