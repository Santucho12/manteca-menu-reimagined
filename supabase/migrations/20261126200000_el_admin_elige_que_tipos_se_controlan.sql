-- El admin elige que tipos de venta se controlan en el cierre (Santiago, 2026-11-26, pedido 126):
-- deja sin efecto lo del 2026-11-19, cuando todos los tipos se controlaban y nadie lo cambiaba.
-- Un tipo nuevo arranca controlado; Local, el del mostrador, no se puede controlar (PV312).
-- No cambia datos ni cierres ya guardados.

create or replace function public.tipos_se_controlan_salvo_local()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.se_controla_en_el_cierre := not new.de_sistema;
  elsif new.de_sistema and new.se_controla_en_el_cierre then
    raise exception 'Local es el tipo de venta del mostrador: no se controla en el cierre'
      using errcode = 'PV312';
  end if;
  return new;
end
$$;

grant update (se_controla_en_el_cierre) on table public.canales_de_venta to authenticated;
