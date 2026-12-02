-- Reversa: todos los tipos de venta vuelven a controlarse, salvo Local, y nadie lo cambia. Los
-- tipos que el admin hubiera apagado quedan controlados otra vez.

update public.canales_de_venta set se_controla_en_el_cierre = not de_sistema
 where se_controla_en_el_cierre is distinct from not de_sistema;

create or replace function public.tipos_se_controlan_salvo_local()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.se_controla_en_el_cierre := not new.de_sistema;
  return new;
end
$$;

revoke update (se_controla_en_el_cierre) on table public.canales_de_venta from authenticated;
