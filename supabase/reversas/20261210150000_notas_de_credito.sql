-- Vuelve a antes de las notas de credito. Las notas cargadas se pierden (son gastos negativos):
-- borrarlas antes, porque el control del monto positivo no las acepta.
drop trigger if exists zz_usar_saldo_a_favor on public.gastos;
drop function if exists public.usar_saldo_a_favor();
drop function if exists public.notas_de_credito_cargar(jsonb);
drop function if exists public.notas_de_credito_anotar(uuid, uuid, date, bigint, text, uuid);
drop function if exists public.saldos_a_favor();
alter table public.gastos drop constraint if exists gastos_monto_valido;
alter table public.gastos add constraint gastos_monto_centavos_check check (monto_centavos > 0);
alter table public.gastos drop column if exists nota_de_la_compra;
alter table public.gastos drop column if exists credito_usado_centavos;
alter table public.gastos drop column if exists es_nota_de_credito;
-- compras_resolver_diferencia y pagos_pendientes vuelven con 20261130140000 y 20261210120000.
