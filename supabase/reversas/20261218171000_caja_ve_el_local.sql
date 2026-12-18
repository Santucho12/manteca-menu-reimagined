-- Vuelve a antes de que la caja viera el local: ve las ventas de los ultimos 30 minutos y sus
-- propios cierres, corrige durante esa media hora y no anula. Se corre antes que la reversa de
-- 20261218170000. No borra datos: las ventas que anulo la caja siguen anuladas.

grant update (anulado, motivo_anulacion) on public.ventas to authenticated;
create policy "ventas: el admin activo anula las de su local" on public.ventas
  for update to authenticated
  using ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  with check ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()));

drop function public.ventas_anular(uuid, text);

create or replace function public.ventas_controlar_edicion(v public.ventas, el_motivo text)
returns void
language plpgsql stable
set search_path = ''
as $$
begin
  if v.id is null then
    raise exception 'No encontramos esa venta' using errcode = 'PV316';
  elsif v.anulado then
    raise exception 'La venta esta anulada' using errcode = 'PV305';
  elsif v.origen = 'fudo' then
    raise exception 'Las ventas de Fudo no se editan' using errcode = 'PV317';
  elsif not public.es_encargado_o_admin()
        and (v.cerrada_en is null or v.cerrada_en < now() - interval '30 minutes') then
    raise exception 'Paso el tiempo para editarla' using errcode = 'PV318';
  elsif char_length(trim(coalesce(el_motivo, ''))) not between 3 and 300 then
    raise exception 'Falta el motivo' using errcode = 'PV319';
  end if;
end
$$;

create or replace function public.cierres_controles(desde date, hasta date)
returns table (cierre_id uuid, canal_id uuid, tipo text, cantidad integer, total_centavos bigint,
  ventas_cantidad bigint, ventas_centavos bigint)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return query
  select k.cierre_id, k.canal_id, t.nombre, k.cantidad, k.total_centavos,
         count(v.id)::bigint, coalesce(sum(v.total_centavos), 0)::bigint
    from public.controles_de_cierre k
    join public.cierres_de_caja c on c.id = k.cierre_id
    join public.canales_de_venta t on t.id = k.canal_id
    left join public.ventas v on v.local_id = c.local_id and v.canal_id = k.canal_id
         and v.fecha = c.fecha and v.turno = c.turno and v.estado = 'cerrada' and not v.anulado
   where c.fecha between desde and hasta
     and ((public.es_encargado_o_admin() and c.local_id = public.local_del_usuario())
          or (c.cargado_por = (select auth.uid()) and public.es_caja_activa()))
   group by k.cierre_id, k.canal_id, t.nombre, k.cantidad, k.total_centavos
   order by t.nombre;
end
$$;

create or replace function public.cierres_con_resultado(desde date, hasta date, persona uuid default null)
returns table (id uuid, fecha date, turno smallint, cargado_por uuid, persona_nombre text,
  anulado boolean, motivo_anulacion text, comentario text, fondo_inicial_centavos bigint,
  efectivo_centavos bigint, credito_centavos bigint, debito_centavos bigint, qr_centavos bigint,
  transferencia_centavos bigint, queda_en_caja_centavos bigint, retiros_centavos bigint,
  gastos_centavos bigint, ingresos_centavos bigint, ventas_efectivo_centavos bigint,
  ventas_credito_centavos bigint, ventas_debito_centavos bigint, ventas_qr_centavos bigint,
  ventas_transferencia_centavos bigint, tolerancia_centavos bigint)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform public.cierres_exigir_quien_carga();
  return query
  select c.id, c.fecha, c.turno, c.cargado_por, p.nombre, c.anulado, c.motivo_anulacion, c.comentario,
    c.fondo_inicial_centavos, c.efectivo_centavos, c.credito_centavos, c.debito_centavos,
    c.qr_centavos, c.transferencia_centavos, c.queda_en_caja_centavos,
    coalesce((select sum(r.monto_centavos) from public.retiros_de_caja r where r.cierre_id = c.id), 0)::bigint,
    coalesce((select sum(g.monto_centavos) from public.gastos g where g.cierre_id = c.id and not g.anulado), 0)::bigint,
    coalesce((select sum(i.monto_centavos) from public.ingresos_de_caja i where i.cierre_id = c.id), 0)::bigint,
    coalesce(v.efectivo, 0)::bigint, coalesce(v.credito, 0)::bigint, coalesce(v.debito, 0)::bigint,
    coalesce(v.qr, 0)::bigint, coalesce(v.transferencia, 0)::bigint,
    coalesce((select k.tolerancia_centavos from public.configuracion_de_caja k where k.local_id = c.local_id), 50000)
  from public.cierres_de_caja c
  join public.perfiles p on p.id = c.cargado_por
  left join lateral (
    select sum(pv.monto_centavos) filter (where pv.medio = 'efectivo') as efectivo,
           sum(pv.monto_centavos) filter (where pv.medio = 'credito') as credito,
           sum(pv.monto_centavos) filter (where pv.medio = 'debito') as debito,
           sum(pv.monto_centavos) filter (where pv.medio = 'qr') as qr,
           sum(pv.monto_centavos) filter (where pv.medio = 'transferencia') as transferencia
      from public.ventas ve
      join public.pagos_de_venta pv on pv.venta_id = ve.id
     where ve.local_id = c.local_id and ve.fecha = c.fecha and ve.turno = c.turno
       and ve.estado = 'cerrada' and not ve.anulado and ve.en_la_caja
  ) v on true
  where c.fecha between desde and hasta
    and (persona is null or c.cargado_por = persona)
    and ((public.es_encargado_o_admin() and c.local_id = public.local_del_usuario())
         or (c.cargado_por = (select auth.uid()) and public.es_caja_activa()))
  order by c.fecha desc, c.turno desc, c.fecha_creacion desc;
end
$$;

alter policy "perfiles: cada uno ve el suyo y quien trabaja, los de su local" on public.perfiles
  using (
    id = (select auth.uid())
    or ((select public.es_admin_activo()) and local_id = (select public.local_del_usuario()))
  );
alter policy "perfiles: cada uno ve el suyo y quien trabaja, los de su local" on public.perfiles
  rename to "perfiles: cada uno ve el suyo y el admin activo los de su local";

alter policy "gastos: caja ve los de los cierres de su local" on public.gastos
  using (
    cierre_id is not null
    and (select public.es_caja_activa())
    and exists (
      select 1 from public.cierres_de_caja c
       where c.id = gastos.cierre_id and c.cargado_por = (select auth.uid())
    )
  );
alter policy "gastos: caja ve los de los cierres de su local" on public.gastos
  rename to "gastos: caja ve los de sus cierres";

alter policy "postergaciones: quien trabaja en el local las ve" on public.postergaciones_de_cierre
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "postergaciones: quien trabaja en el local las ve" on public.postergaciones_de_cierre
  rename to "postergaciones: el encargado o admin ve las de su local";
create policy "postergaciones: caja activa ve las suyas" on public.postergaciones_de_cierre
  for select to authenticated
  using (public.es_caja_activa() and postergado_por = (select auth.uid()));

alter policy "controles: quien trabaja en el local los ve" on public.controles_de_cierre
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "controles: quien trabaja en el local los ve" on public.controles_de_cierre
  rename to "controles: el encargado o admin ve los de su local";
create policy "controles: caja activa ve los de sus cierres" on public.controles_de_cierre
  for select to authenticated
  using (
    public.es_caja_activa()
    and exists (
      select 1 from public.cierres_de_caja c
       where c.id = controles_de_cierre.cierre_id and c.cargado_por = (select auth.uid())
    )
  );

alter policy "cierres_de_caja: quien trabaja en el local los ve" on public.cierres_de_caja
  using (((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()))
         or (cargado_por = (select auth.uid()) and (select public.es_caja_activa())));
alter policy "cierres_de_caja: quien trabaja en el local los ve" on public.cierres_de_caja
  rename to "cierres_de_caja: el encargado o admin ve los de su local y caja los suyos";

alter policy "canales_de_venta: quien trabaja en el local los ve" on public.canales_de_venta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "canales_de_venta: quien trabaja en el local los ve" on public.canales_de_venta
  rename to "canales_de_venta: el encargado o admin ve los de su local";

alter function public.renglones_cobrados(date, date) security invoker;
revoke select (id, local_id, venta_id, producto_id, presentacion_id, descripcion, surtida, cantidad,
  precio_unitario_centavos, precio_menu_centavos, precio_cambiado, subtotal_centavos,
  fecha_creacion, fecha_actualizacion) on public.renglones_de_venta from authenticated;
grant select on public.renglones_de_venta to authenticated;

alter policy "renglones_de_venta: quien trabaja en el local los ve" on public.renglones_de_venta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "renglones_de_venta: quien trabaja en el local los ve" on public.renglones_de_venta
  rename to "renglones_de_venta: el encargado o admin ve los de su local";
create policy "renglones_de_venta: caja ve los de los ultimos 30 minutos" on public.renglones_de_venta
  for select to authenticated
  using (
    (select public.es_caja_activa())
    and local_id = (select public.local_del_usuario())
    and exists (
      select 1 from public.ventas v
       where v.id = renglones_de_venta.venta_id and v.cerrada_en >= now() - interval '30 minutes'
    )
  );

alter policy "pagos_de_venta: quien trabaja en el local los ve" on public.pagos_de_venta
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "pagos_de_venta: quien trabaja en el local los ve" on public.pagos_de_venta
  rename to "pagos_de_venta: el encargado o admin ve los de su local";
create policy "pagos_de_venta: caja ve los de los ultimos 30 minutos" on public.pagos_de_venta
  for select to authenticated
  using (
    (select public.es_caja_activa())
    and local_id = (select public.local_del_usuario())
    and exists (
      select 1 from public.ventas v
       where v.id = pagos_de_venta.venta_id and v.cerrada_en >= now() - interval '30 minutes'
    )
  );

alter policy "ventas: quien trabaja en el local las ve" on public.ventas
  using ((select public.es_encargado_o_admin()) and local_id = (select public.local_del_usuario()));
alter policy "ventas: quien trabaja en el local las ve" on public.ventas
  rename to "ventas: el encargado o admin ve las de su local";
create policy "ventas: caja ve las de los ultimos 30 minutos" on public.ventas
  for select to authenticated
  using (
    (select public.es_caja_activa())
    and local_id = (select public.local_del_usuario())
    and cerrada_en >= now() - interval '30 minutes'
  );

-- Los nombres como los dejo 20261218170000, que su reversa busca.
alter policy "renglones_de_preparacion: el encargado o admin los ve" on public.renglones_de_preparacion
  rename to "renglones_de_preparacion: el encargado o admin ve lo de su local";
alter policy "proveedores_de_formas: el encargado o admin las cambia" on public.proveedores_de_formas
  rename to "proveedores_de_formas: el encargado o admin cambia las de su local";
alter policy "cierres_de_caja: el encargado o admin revisa y anula" on public.cierres_de_caja
  rename to "cierres_de_caja: el encargado o admin revisa y anula los de su local";
