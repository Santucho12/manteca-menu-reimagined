-- Reproducciones de la segunda vuelta de Costos (docs/verificacion-panel.md, hallazgos 30 a 33).
-- Contra mantecatest, Local de ejemplo. Cada bloque corre en una transaccion y termina en
-- rollback: no deja nada escrito. El admin es la cuenta de Santiago en el Local de ejemplo.

-- #30 · Cambiar el contenido de una forma de compra reescribe el costo de las compras viejas.
-- Esperado: la harina sigue costando lo que se pago por la bolsa de 25 kg ($0,72 el gramo).
-- Real: pasa a $0,36 el gramo y 6 formas cambian de costo (Baguette $207,34 -> $114,64).
begin;
select set_config('request.jwt.claims', '{"sub":"9ab12acb-0b88-4889-bdb1-90b5dde0b286","role":"authenticated"}', true);
set local role authenticated;
create temp table antes on commit drop as select * from costos_de_productos();
select costo_por_unidad as harina_antes from costo_de_insumos()
 where insumo_id = (select id from insumos where nombre = 'Harina 000');
update formas_de_compra set contenido = contenido * 2
 where como_se_compra = 'Bolsa de 25 kg' and insumo_id = (select id from insumos where nombre = 'Harina 000');
select (select costo_por_unidad from costo_de_insumos()
          where insumo_id = (select id from insumos where nombre = 'Harina 000')) as harina_despues,
       count(*) as formas_que_cambiaron,
       min(p.nombre || ' ' || pr.nombre || ': ' || a.costo_centavos || ' -> ' || d.costo_centavos) as ejemplo
  from antes a join costos_de_productos() d using (producto_id, presentacion_id)
  join productos p on p.id = a.producto_id join presentaciones pr on pr.id = a.presentacion_id
 where a.costo_centavos is distinct from d.costo_centavos;
rollback;

-- #31 · Sumar una forma por unidad a una categoria que se vende por peso lee el rinde en gramos
-- como unidades. Esperado: la Unidad nueva queda sin costo hasta tener receta (o un aviso).
-- Real: Palmeritas Unidad cuesta $2,75 (la tanda de 1.600 g leida como 1.600 unidades), estado ok.
-- #32 · Y si el producto no vende esa Unidad (forma apagada), la base pide receta propia para
-- el Por cuarto: Chipa queda en sin_unidades, pero la pagina de la receta (recetaPorTamano y
-- rindeEnGramos miran solo las formas que vende) muestra una sola receta que «rinde en gramos».
begin;
insert into presentaciones (local_id, categoria_id, nombre, orden, unidades)
select c.local_id, c.id, 'Unidad (prueba)', 9, 1
  from categorias c join locales l on l.id = c.local_id
 where l.nombre = 'Local de ejemplo' and c.nombre = 'Clásicos';
insert into formas_apagadas (local_id, producto_id, presentacion_id)
select p.local_id, p.id, pr.id
  from productos p join presentaciones pr on pr.categoria_id = p.categoria_id and pr.nombre = 'Unidad (prueba)'
  join locales l on l.id = p.local_id
 where l.nombre = 'Local de ejemplo' and p.nombre = 'Chipa';
select p.nombre, pr.nombre as forma, c.costo_centavos, c.estado
  from costos_de_productos_del_local((select id from locales where nombre = 'Local de ejemplo')) c
  join productos p on p.id = c.producto_id join presentaciones pr on pr.id = c.presentacion_id
 where p.nombre in ('Chipa', 'Palmeritas') order by 1, 2;
rollback;

-- #33 · Editar una venta vieja le pone el costo de hoy. Esperado: la venta del 1/10 conserva
-- el costo que guardo ($581,69). Real: queda con el de hoy ($608,18), aunque solo cambio el medio.
begin;
select set_config('request.jwt.claims', '{"sub":"9ab12acb-0b88-4889-bdb1-90b5dde0b286","role":"authenticated"}', true);
set local role authenticated;
select set_config('x.venta', (
  select v.id::text from ventas v
    join renglones_de_venta r on r.venta_id = v.id
    join productos p on p.id = r.producto_id join categorias c on c.id = p.categoria_id
   where c.nombre = 'Laminados' and not v.anulado and v.descuento_centavos = 0
     and v.cerrada_en between '2026-10-01' and '2026-10-31' and not r.precio_cambiado
     and (select count(*) from renglones_de_venta x where x.venta_id = v.id) = 1
   order by v.cerrada_en limit 1), true);
select set_config('x.antes', (select costo_unitario_centavos::text from renglones_de_venta
                                where venta_id = current_setting('x.venta')::uuid), true);
with r as (
  select r.*, coalesce(
           (select monto_centavos from precios x where x.activo and x.presentacion_id = r.presentacion_id and x.producto_id = r.producto_id),
           (select monto_centavos from precios x where x.activo and x.presentacion_id = r.presentacion_id and x.producto_id is null)) as pm
    from renglones_de_venta r where r.venta_id = current_setting('x.venta')::uuid)
select public.ventas_editar(current_setting('x.venta')::uuid,
         jsonb_build_object(
           'renglones', jsonb_build_array(jsonb_build_object('producto_id', r.producto_id,
             'presentacion_id', r.presentacion_id, 'cantidad', r.cantidad::int, 'precio_centavos', r.pm)),
           'pagos', jsonb_build_array(jsonb_build_object('medio', 'efectivo', 'monto_centavos', (r.cantidad * r.pm)::bigint))),
         'Prueba: cambio el medio de pago')
  from r;
select current_setting('x.antes') as costo_antes, r.costo_unitario_centavos as costo_despues
  from renglones_de_venta r where r.venta_id = current_setting('x.venta')::uuid;
rollback;
