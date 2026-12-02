-- Una categoria nueva arranca mostrandose en la carta (pedido 130). La carta no la muestra
-- hasta que tenga un producto visible con precio. Las categorias que ya existen no cambian.
alter table public.categorias alter column visible set default true;
