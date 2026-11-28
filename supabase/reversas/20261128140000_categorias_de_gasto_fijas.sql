-- Reversa de 20261128140000_categorias_de_gasto_fijas: borra la marca de categoria fija (se
-- pierde cuales estaban marcadas) y vuelve el calculo de fijos de 20261127120000.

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
    select coalesce(sum(g.monto_centavos)
                      filter (where coalesce(g.recurrente_id, pp.recurrente_id) is not null), 0)::bigint,
           coalesce(sum(g.monto_centavos)
                      filter (where coalesce(g.recurrente_id, pp.recurrente_id) is null), 0)::bigint
      from public.gastos g
      left join public.gastos_por_pagar pp on pp.id = g.por_pagar_id
     where g.local_id = public.local_del_usuario() and not g.anulado
       and g.fecha between desde and hasta;
end
$$;

revoke insert (es_fija), update (es_fija) on table public.categorias_de_gasto from authenticated;
alter table public.categorias_de_gasto drop column if exists es_fija;
