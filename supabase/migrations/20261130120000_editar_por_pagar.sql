-- Lo por pagar se puede editar (Santiago, 2026-11-30, pedido 185). De un fijo, solo el monto, la
-- descripcion y el medio de ese pago; de una compra, no lo que sale de lo que vino; y lo pagado
-- se corrige en su pago. El alta y los cambios ya quedan en la auditoria.

create or replace function public.reglas_de_edicion_de_por_pagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Los procesos y las compras tienen sus propias reglas.
  if (select auth.uid()) is null
     or coalesce(current_setting('manteca.desde_compras', true), '') = 'si' then
    return new;
  end if;
  if exists (select 1 from public.gastos g where g.por_pagar_id = new.id and not g.anulado) then
    raise exception 'Ya esta pagado: se corrige el pago' using errcode = 'PG216';
  end if;
  -- Con otra fecha, el proceso volveria a cargar el vencimiento original del fijo.
  if old.recurrente_id is not null
     and (new.vencimiento <> old.vencimiento or new.categoria_id <> old.categoria_id
          or new.proveedor_id is distinct from old.proveedor_id) then
    raise exception 'La fecha, la categoria y el proveedor son los del fijo'
      using errcode = 'PG217';
  end if;
  if new.categoria_id <> old.categoria_id
     or new.proveedor_id is distinct from old.proveedor_id then
    if old.compra_id is not null then
      raise exception 'Es lo por pagar de una compra: se anula la compra' using errcode = 'PG212';
    end if;
    perform public.gastos_validar_categoria_y_proveedor(new.local_id, new.categoria_id,
      new.proveedor_id, old.proveedor_id);
  end if;
  if new.medio_de_pago is not null and new.medio_de_pago is distinct from old.medio_de_pago then
    perform public.gastos_exigir_medio(new.medio_de_pago::text, old.medio_de_pago::text);
  end if;
  return new;
end
$$;

revoke all on function public.reglas_de_edicion_de_por_pagar() from public, anon, authenticated;

-- Corre despues de "reglas" (orden alfabetico), que ya frena lo anulado.
drop trigger if exists reglas_de_edicion on public.gastos_por_pagar;
create trigger reglas_de_edicion before update on public.gastos_por_pagar
  for each row when (
    (old.vencimiento, old.categoria_id, old.monto_centavos, old.descripcion, old.proveedor_id,
     old.medio_de_pago) is distinct from
    (new.vencimiento, new.categoria_id, new.monto_centavos, new.descripcion, new.proveedor_id,
     new.medio_de_pago))
  execute function public.reglas_de_edicion_de_por_pagar();

grant update (vencimiento, categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago)
  on table public.gastos_por_pagar to authenticated;
