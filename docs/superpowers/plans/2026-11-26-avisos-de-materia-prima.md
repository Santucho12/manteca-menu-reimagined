# Avisos de Materia prima en Inicio: plan (pedido 120)

## Global Constraints

- TDD: primero el test, verlo fallar. Sin mocks: lo puro se llama directo y lo que lee, contra la
  base de pruebas de esta computadora (`mantecatest`).
- Funciones de `.ts` hasta 20 líneas, componentes hasta 80, archivos hasta 300. La lógica no vive
  en los `.tsx`.
- Español con voseo. Plata en centavos enteros. El día es el de Argentina y hoy entra como
  parámetro.
- Sin migración. Sin push. El e2e se corre solo si Santiago lo pide. Decide Santiago: aplicar a
  la real, publicar y toda excepción.

## Tareas

1. Reglas puras (`src/lib/inicio/casosDeMateriaPrima.ts`) y sus textos
   (`avisosDeMateriaPrima.ts`), con grupos, color e íconos.
2. Lecturas (`lecturasDeMateriaPrima.ts`) e Inicio.
3. Filtro «Sin precio en recetas» en Materia prima.
4. Ayudas, `docs/modulos/09-inicio.md` y `10-materia-prima.md`, `e2e`, capturas y cierre.
