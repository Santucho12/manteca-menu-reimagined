-- Revision de Reportes (pedido 129): una categoria de gastos se puede marcar como fija (alquiler,
-- sueldos). Todo lo de una categoria fija cuenta como gasto fijo en el Balance, ademas de lo que
-- pago un gasto fijo. Arranca sin marcar: la marca el admin desde Gastos, en Categorias.

alter table public.categorias_de_gasto
  add column if not exists es_fija boolean not null default false;

-- El admin la marca al crear o al editar la categoria; la policy ya deja escribir solo al admin.
grant insert (es_fija), update (es_fija) on table public.categorias_de_gasto to authenticated;

create or replace function public.reporte_gastos_fijos(desde date, hasta date)
returns table (fijos_centavos bigint, variables_centavos bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.reportes_exigir_admin();
  return query
    with g as (
      select g.monto_centavos,
             coalesce(g.recurrente_id, pp.recurrente_id) is not null or c.es_fija fijo
        from public.gastos g
        join public.categorias_de_gasto c on c.id = g.categoria_id
        left join public.gastos_por_pagar pp on pp.id = g.por_pagar_id
       where g.local_id = public.local_del_usuario() and not g.anulado
         and g.fecha between desde and hasta
    )
    select coalesce(sum(g.monto_centavos) filter (where g.fijo), 0)::bigint,
           coalesce(sum(g.monto_centavos) filter (where not g.fijo), 0)::bigint
      from g;
end
$$;
