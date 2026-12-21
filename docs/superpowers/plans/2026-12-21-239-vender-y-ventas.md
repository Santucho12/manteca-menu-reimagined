# Pedido 239: Vender y Ventas — plan

> **Para quien lo ejecute:** se usa `superpowers:executing-plans`, en esta misma sesión. Los pasos van
> con casillas.

**Objetivo:** cobrar y corregir una venta sin que se trabe, sin perder ninguna y sin cambiar lo que no
se tocó.

**Cómo:** la base reconoce por su id cada renglón que ya estaba en la venta y lo respeta. La pantalla
hace la misma cuenta. La cola sin conexión decide venta por venta.

**Spec:** `docs/superpowers/specs/2026-12-21-arreglos-de-la-revision-general-design.md`, pedido 239.

## Restricciones globales

Las del spec: tests primero y sin mocks, contra la base de pruebas; 20 líneas por función en `.ts`, 80
por componente y 300 por archivo; español con voseo; centavos enteros; nada se borra; la base real y la
publicación, solo con OK de Santiago.

## Qué podría morder y no está en los puntos

1. Una venta editada desde una pestaña vieja, sin ids: todo al precio de hoy, como antes (tarea 1).
2. Un id de renglón de otra venta: se rechaza con `PV304` (tarea 1).
3. La misma venta de la cola mandada dos veces: una sola en la base (tarea 5; ya lo cubre la clave).
4. Una cola guardada por la versión anterior, sin detalle ni autor: se manda igual (tarea 5).
5. Un descuento de «7.5» %: es 7,5 y no 75 (tarea 3).

---

### Tarea 1 · La base: surtidas a mano, editar sin cambiar lo demás y descuento con decimales

**Archivos:** `supabase/migrations/20261221120000_vender_y_editar_sin_cambiar_lo_demas.sql`, su reversa y
`supabase/schema.sql`. Tests: `tests/reglas/surtidas-a-mano.base.test.ts`,
`tests/reglas/editar-sin-cambiar-lo-demas.base.test.ts`, `tests/reglas/descuento-con-decimales.base.test.ts`
y `tests/rls/vender.base.test.ts`.

**Deja:**
- `ventas_para_editar(la_venta uuid)`: renglones guardados, sin el costo. `renglon_id, producto_id,
  presentacion_id, categoria_id, descripcion, cantidad, precio_centavos, menu_centavos,
  subtotal_centavos, precio_cambiado, surtida, unidades, gramos_de_la_forma, compartido`.
- `ventas_editar(la_venta, datos, el_motivo)`: cada renglón de `datos` puede llevar `renglon_id`.
- `ventas.descuento_porcentaje numeric(5,2)`.

- [ ] Tests que fallan: docena surtida a $15.000 (menú $18.000), marcada, con su precio de menú y en
      `reporte_lo_que_no_se_cobro`; editar el medio con el menú cambiado no mueve total, nombre, precio
      ni subtotal; producto desactivado sigue; lo sumado, a precio de hoy; 14 surtidas por cantidad
      quedan igual al tocar otra categoría; costo de lo surtido; tipo desactivado se conserva y no se
      elige en otra; `renglon_id` ajeno da `PV304`; 7,5 % y total final con centavos; invitado y otro
      local no leen `ventas_para_editar`.
- [ ] Migración, verla pasar, probar la reversa, `get_advisors`.
- [ ] Commit de tests y commit de migración.

### Tarea 2 · La cuenta en pantalla con lo guardado

**Archivos:** `src/lib/vender/{ticket,cuenta,catalogo,esquemas}.ts`,
`src/lib/ventas/ticketGuardado.ts` (nuevo), `src/lib/ventas/{edicion,consultas}.ts`,
`ventas/[id]/editar/*`.

**Deja:** `ticketDeLaVenta(filas: RenglonParaEditar[], catalogo): RenglonDelTicket[]`;
`RenglonDelTicket.guardado?: { id, cantidad, gramos?, precioEspecial?, subtotalCentavos, deLaCategoria }`;
`tiposParaEditar(tipos, canal)`; `renglonesParaEditar(cliente, id)`.

- [ ] Tests puros: el ticket trae lo guardado; la cuenta de una categoría sin tocar da sus subtotales; al
      tocarla se rehace; `preciosAlDia` no pisa ni saca lo guardado; el tipo desactivado se suma a la lista.
- [ ] Test de base: la cuenta de la pantalla y la de la base dan lo mismo en los casos de la tarea 1.
- [ ] Código, verlos pasar, commit.

### Tarea 3 · Descuento, qué falta y el error a la vista

**Archivos:** `src/lib/vender/{descuento,cobro,escritura,useMostrador}.ts`, `vender/{Cobro,PartesDelCobro,Mostrador}.tsx`,
`EditorDeVenta.tsx`, `src/lib/ventas/pantalla.ts`.

**Deja:** `estadoDelDescuento(abierto, escrito, sumaCentavos): { elegido, falta }`;
`loQueFalta(partes): string | null`; `descuentoDeLaVenta(venta): { como, enMonto } | null`.

- [ ] Tests puros con los casos del punto 3 y los mensajes de `PV313`, `PV316` y `PV323`.
- [ ] Código, verlos pasar, commit.

### Tarea 4 · Balanza, precio con centavos, buscador y la oferta

**Archivos:** `src/lib/vender/{balanza,ofertas,busqueda}.ts` (nuevos), `vender/{Balanza,Cuenta,Catalogo}.tsx`.

**Deja:** `gramosEscritos(texto): number | null`; `ofertaDe(unidades, hoyCentavos, paquetes): { faltan, seriaCentavos } | null`;
`productosQueCoinciden(catalogo, texto)`.

- [ ] Tests puros (los números del punto 19), código, verlos pasar, commit.

### Tarea 5 · Ventas sin mandar

**Archivos:** `src/lib/vender/{cola,trasMandar,deLaCola}.ts`, `vender/{SinMandar,VentaSinMandar,VenderEnPantalla}.tsx`,
`vender/acciones.ts`, `caja/page.tsx`, migración `20261221130000_descartar_venta_sin_mandar.sql`.

**Deja:** `trasMandar(resultado): 'sacar' | 'esperar' | 'marcar'`; `esDeOtraPersona(venta, quien)`;
`ticketDeLaCola(venta, catalogo)`; `ventas_descartar_sin_mandar(datos jsonb, el_motivo text)`.

- [ ] Tests puros y de base, código, verlos pasar, commit.

### Tarea 6 · Sesión cerrada

**Archivos:** `src/lib/supabase/proxy.ts`, `src/lib/vender/useMostrador.ts`.

- [ ] Prueba en vivo que falla: con la sesión cerrada, cobrar avisa de la sesión y la venta entra al
      volver a ingresar; cargar un gasto dice «Tu sesión venció» y lo escrito queda.
- [ ] El pedido de una acción (`next-action`) sin sesión no se redirige: contesta la acción. Commit.

### Tarea 7 · Lista de Ventas y estado del turno

**Archivos:** `src/lib/ventas/consultas.ts`, `PartesDeLaVenta.tsx`, `src/lib/caja/useEstadoDelTurno.ts`.

- [ ] Test de base del filtro por medio y puro del texto; código; commit.

### Tarea 8 · Prueba en vivo y documentos

- [ ] `e2e/vender-sin-trabas.spec.ts` y `e2e/ventas-editar.spec.ts`, en compu y celular.
- [ ] Capturas miradas. `docs/modulos/05-ventas.md`, las ayudas de Vender y Ventas y `PEDIDOS.md`.
