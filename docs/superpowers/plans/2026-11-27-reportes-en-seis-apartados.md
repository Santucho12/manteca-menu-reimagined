# Reportes en seis apartados: plan (pedido 129)

Diseño en `docs/superpowers/specs/2026-11-27-reportes-en-seis-apartados-design.md`.

## Global Constraints

- TDD: primero el test, verlo fallar, después el código. Sin mocks: lo puro se llama directo; lo
  que lee la base, contra `mantecatest`, sembrando y borrando lo propio en 2017.
- Cada cálculo con un caso armado a mano y sus invariantes (lo repartido suma el total).
- Funciones de `.ts` hasta 20 líneas, componentes hasta 80, archivos hasta 300. La lógica no vive
  en los `.tsx`.
- Español con voseo. Plata en centavos enteros. El día es el de Argentina y hoy entra como
  parámetro.
- Funciones de la base `security invoker`, con `reportes_exigir_admin()` y el local del usuario;
  cada una con su test de rechazo por rol. Migración solo en `mantecatest`, con reversa probada.
- Sin push. Decide Santiago: aplicar a pruebas y a la real, publicar y toda excepción.
- Cada tarea corre sus tests nuevos y `npm run tipos`. Al cerrar: lint, puros, base de Reportes,
  build y el e2e de Reportes en los dos tamaños.

## Tareas

1. **Base.** Tests de base de las siete funciones (reglas y rechazo) → verlos fallar → migración
   y reversa → aplicar en `mantecatest` → verlos pasar → probar la reversa y volver a aplicar →
   `schema.sql`, tipos y advisors.
2. **Cálculos puros.** `momentos.ts` (día de la semana con promedio, hora, turno), `medios.ts`,
   `personas.ts`, `noCobrado.ts`, `proveedores.ts`, `fijos.ts`, `productos` (ventas con ganancia,
   por categoría) y el arreglo de `caja.ts` (por medio, sin compensar, por turno, retiros).
3. **Consultas** en `consultas.ts` y las piezas comunes: la lista de seis, «Ver todos (N)» por
   bloque y las rutas viejas que llevan a su apartado.
4. **Pantallas:** Ventas, Cobros, Productos, Gastos, Caja y equipo, Balance.
5. **Ayuda de Reportes, `docs/modulos/08-reportes.md`, `e2e/reportes.spec.ts` y responsive.**
6. **Cierre:** lint, puros, base de Reportes, build, e2e de Reportes en los dos tamaños,
   capturas mirándolas, `PEDIDOS.md`.
