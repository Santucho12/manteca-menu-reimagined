-- Siembra de la base de PRUEBAS (Santiago, 2026-12-10): materia prima, formas de compra,
-- proveedores, preparaciones y recetas del local principal. Corre como prueba.admin.
select set_config('request.jwt.claims',
  '{"sub":"e926c5bb-a22c-47d0-8f3a-b78bf3f10987","role":"authenticated"}', false);

create temp table semilla_insumos (nombre text, unidad text, forma text, contenido numeric,
  proveedor text, precio bigint);
insert into semilla_insumos values
 ('Harina 000','g','Bolsa de 25 kg',25000,'Molino San José',1800000),
 ('Harina 0000','g','Bolsa de 25 kg',25000,'Molino San José',2100000),
 ('Harina integral','g','Bolsa de 25 kg',25000,'Molino San José',2400000),
 ('Azúcar','g','Bolsa de 50 kg',50000,'Molino San José',5200000),
 ('Azúcar impalpable','g','Bolsa de 10 kg',10000,'Molino San José',1600000),
 ('Sal fina','g','Paquete de 1 kg',1000,'Molino San José',90000),
 ('Almidón de mandioca','g','Bolsa de 5 kg',5000,'Molino San José',950000),
 ('Manteca','g','Caja de 20 kg',20000,'Lácteos del Valle',19000000),
 ('Margarina de hojaldre','g','Caja de 10 kg',10000,'Lácteos del Valle',6200000),
 ('Leche entera','ml','Sachet de 1 l',1000,'Lácteos del Valle',110000),
 ('Crema de leche','ml','Pote de 5 l',5000,'Lácteos del Valle',2600000),
 ('Queso fontina','g','Horma de 4 kg',4000,'Lácteos del Valle',4800000),
 ('Huevos','unidad','Maple de 30',30,'Granja El Nido',650000),
 ('Levadura fresca','g','Paquete de 500 g',500,'Distribuidora Dulce',240000),
 ('Dulce de leche repostero','g','Balde de 10 kg',10000,'Distribuidora Dulce',4800000),
 ('Chocolate cobertura','g','Barra de 1 kg',1000,'Distribuidora Dulce',1400000),
 ('Dulce de membrillo','g','Cajón de 5 kg',5000,'Distribuidora Dulce',1500000),
 ('Grasa vacuna','g','Pan de 1 kg',1000,'Distribuidora Dulce',350000),
 ('Aceite de oliva','ml','Lata de 5 l',5000,'Distribuidora Dulce',4200000),
 ('Esencia de vainilla','ml','Botella de 1 l',1000,'Distribuidora Dulce',600000),
 ('Café en grano','g','Bolsa de 1 kg',1000,'Café del Norte',2800000),
 ('Cacao amargo','g','Bolsa de 1 kg',1000,'Café del Norte',1200000),
 ('Leche de almendras','ml','Caja de 1 l',1000,'Café del Norte',380000),
 ('Vasos térmicos','unidad','Caja de 1000',1000,'Envases del Centro',9500000),
 ('Bolsas de papel','unidad','Paquete de 500',500,'Envases del Centro',2100000),
 ('Cajas de cartón','unidad','Paquete de 100',100,'Envases del Centro',1800000);

insert into public.insumos (nombre, unidad_de_uso, observaciones)
select s.nombre, s.unidad::public.unidad_de_uso, 'Se guarda en el depósito.'
  from semilla_insumos s
 where not exists (select 1 from public.insumos i where i.nombre = s.nombre and i.local_id = public.local_del_usuario());

insert into public.formas_de_compra (insumo_id, como_se_compra, contenido)
select i.id, s.forma, s.contenido from semilla_insumos s
  join public.insumos i on i.nombre = s.nombre and i.local_id = public.local_del_usuario()
 where not exists (select 1 from public.formas_de_compra f where f.insumo_id = i.id);

insert into public.proveedores_de_formas (proveedor_id, forma_de_compra_id, precio_referencia_centavos)
select p.id, f.id, s.precio from semilla_insumos s
  join public.insumos i on i.nombre = s.nombre and i.local_id = public.local_del_usuario()
  join public.formas_de_compra f on f.insumo_id = i.id
  join public.proveedores p on p.nombre = s.proveedor and p.local_id = public.local_del_usuario()
 where not exists (select 1 from public.proveedores_de_formas u
                    where u.proveedor_id = p.id and u.forma_de_compra_id = f.id);

-- 'Insumo:cantidad;Insumo:cantidad' a renglones con el id de cada insumo.
create function pg_temp.renglones(lista text) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('insumo_id', i.id, 'cantidad', split_part(x, ':', 2)::numeric))
    from unnest(string_to_array(lista, ';')) x
    join public.insumos i on i.nombre = split_part(x, ':', 1) and i.local_id = public.local_del_usuario()
$$;

create function pg_temp.preparacion(nombre text, rinde numeric, lista text) returns void
language sql as $$
  select public.preparaciones_guardar(jsonb_build_object('nombre', nombre, 'unidad_de_uso', 'g',
    'rinde', rinde, 'renglones', pg_temp.renglones(lista)))
   where not exists (select 1 from public.insumos i where i.nombre = preparacion.nombre
                      and i.local_id = public.local_del_usuario())
$$;

select pg_temp.preparacion('Crema pastelera', 1000,
  'Leche entera:800;Huevos:4;Azúcar:200;Harina 0000:60;Esencia de vainilla:10');
select pg_temp.preparacion('Masa de hojaldre', 2000,
  'Harina 0000:1000;Margarina de hojaldre:700;Sal fina:20;Leche entera:300');
select pg_temp.preparacion('Masa de medialunas', 2500,
  'Harina 0000:1300;Manteca:400;Azúcar:250;Huevos:4;Levadura fresca:50;Leche entera:500;Sal fina:20');
select pg_temp.preparacion('Masa de pan', 3000,
  'Harina 000:1800;Levadura fresca:60;Sal fina:36;Aceite de oliva:50');
select pg_temp.preparacion('Ganache de chocolate', 1000, 'Chocolate cobertura:600;Crema de leche:400');

create function pg_temp.receta(producto text, presentacion text, lista text) returns void
language sql as $$
  select public.recetas_guardar(jsonb_build_object(
    'producto_id', p.id,
    'presentacion_id', (select pr.id from public.presentaciones pr join public.precios x on x.presentacion_id = pr.id
                         where x.producto_id = p.id and pr.nombre = presentacion limit 1),
    'rinde', 1, 'desperdicio_porcentaje', 3, 'renglones', pg_temp.renglones(lista)))
    from public.productos p
   where p.nombre = producto and p.local_id = public.local_del_usuario()
$$;

select pg_temp.receta('Medialuna', null, 'Masa de medialunas:45;Azúcar:5');
select pg_temp.receta('Carasucia', null, 'Masa de medialunas:50;Azúcar:8');
select pg_temp.receta('Flor', null, 'Masa de hojaldre:50;Dulce de membrillo:15');
select pg_temp.receta('Martita (Santiagueña)', null, 'Masa de medialunas:50;Dulce de membrillo:15');
select pg_temp.receta('Moñito', null, 'Masa de hojaldre:45;Azúcar:5');
select pg_temp.receta('Trenzita', null, 'Masa de medialunas:50;Crema pastelera:15');
select pg_temp.receta('Cañoncito', 'Unidad', 'Masa de hojaldre:70;Dulce de leche repostero:40;Bolsas de papel:1');
select pg_temp.receta('Croissant', 'Unidad', 'Masa de medialunas:90;Bolsas de papel:1');
select pg_temp.receta('Croissant relleno', 'Unidad', 'Masa de medialunas:90;Crema pastelera:40;Bolsas de papel:1');
select pg_temp.receta('Danesa', 'Unidad', 'Masa de hojaldre:80;Crema pastelera:30;Dulce de membrillo:20');
select pg_temp.receta('Garrita', 'Unidad', 'Masa de hojaldre:80;Dulce de membrillo:30');
select pg_temp.receta('Medialuna XL', 'Unidad', 'Masa de medialunas:110');
select pg_temp.receta('Medialuna XL rellena', 'Unidad', 'Masa de medialunas:110;Dulce de leche repostero:50');
select pg_temp.receta('Napoleón', 'Unidad', 'Masa de hojaldre:100;Crema pastelera:60;Azúcar impalpable:5');
select pg_temp.receta('Pan de chocolate', 'Unidad', 'Masa de medialunas:90;Ganache de chocolate:25');
select pg_temp.receta('Baguette', 'Unidad', 'Masa de pan:300;Bolsas de papel:1');
select pg_temp.receta('Focaccia', 'Unidad', 'Masa de pan:400;Aceite de oliva:30');
select pg_temp.receta('Pan de campo', 'Unidad', 'Masa de pan:700;Bolsas de papel:1');
select pg_temp.receta('Pan integral', 'Unidad', 'Harina integral:400;Levadura fresca:12;Sal fina:8');
select pg_temp.receta('Pan lactal', 'Unidad', 'Masa de pan:600;Manteca:30');
select pg_temp.receta('Bizcochitos (manteca/grasa)', 'Por cuarto', 'Harina 000:160;Grasa vacuna:50;Sal fina:4;Levadura fresca:4;Bolsas de papel:1');
select pg_temp.receta('Chipa', 'Por cuarto', 'Almidón de mandioca:120;Queso fontina:80;Huevos:1;Leche entera:30;Bolsas de papel:1');
select pg_temp.receta('Palitos chinos', 'Por cuarto', 'Masa de hojaldre:230;Azúcar:20;Bolsas de papel:1');
select pg_temp.receta('Palmeritas', 'Por cuarto', 'Masa de hojaldre:220;Azúcar:30;Bolsas de papel:1');
select pg_temp.receta('Americano', 'Mediano', 'Café en grano:9;Vasos térmicos:1');
select pg_temp.receta('Americano', 'Grande', 'Café en grano:14;Vasos térmicos:1');
select pg_temp.receta('Café con leche', 'Mediano', 'Café en grano:9;Leche entera:150;Vasos térmicos:1');
select pg_temp.receta('Café con leche', 'Grande', 'Café en grano:14;Leche entera:250;Vasos térmicos:1');
select pg_temp.receta('Café con leche frío', 'Grande', 'Café en grano:14;Leche entera:250;Vasos térmicos:1');
select pg_temp.receta('Capuccino', 'Grande', 'Café en grano:14;Leche entera:200;Cacao amargo:3;Vasos térmicos:1');
select pg_temp.receta('Cortado', 'Mediano', 'Café en grano:9;Leche entera:60;Vasos térmicos:1');
select pg_temp.receta('Cortado', 'Grande', 'Café en grano:14;Leche entera:100;Vasos térmicos:1');
select pg_temp.receta('Espresso doble', 'Mediano', 'Café en grano:14;Vasos térmicos:1');
select pg_temp.receta('Lágrima', 'Mediano', 'Café en grano:4;Leche entera:180;Vasos térmicos:1');
select pg_temp.receta('Lágrima', 'Grande', 'Café en grano:6;Leche entera:280;Vasos térmicos:1');
select pg_temp.receta('Mocaccino', 'Grande', 'Café en grano:14;Leche entera:180;Chocolate cobertura:20;Vasos térmicos:1');
select pg_temp.receta('Submarino', 'Grande', 'Leche entera:300;Chocolate cobertura:30;Vasos térmicos:1');
select pg_temp.receta('Leche vegetal', 'Unidad', 'Leche de almendras:150');
select pg_temp.receta('Shot espresso', 'Unidad', 'Café en grano:9');

insert into public.configuracion_de_costos (recargo_objetivo_porcentaje, recargo_minimo_porcentaje)
select 200, 120 where not exists (select 1 from public.configuracion_de_costos c where c.local_id = public.local_del_usuario());

insert into public.costos_de_presentacion (presentacion_id, agregado_centavos)
select pr.id, case when pr.nombre = 'Por cuarto' then 25000 else 8000 end
  from public.presentaciones pr
 where pr.local_id = public.local_del_usuario() and pr.activo
   and not exists (select 1 from public.costos_de_presentacion c where c.presentacion_id = pr.id);

select (select count(*) from public.insumos where local_id = public.local_del_usuario()) insumos,
       (select count(*) from public.recetas where local_id = public.local_del_usuario()) recetas,
       (select count(*) from public.renglones_de_preparacion) renglones_de_preparacion;
