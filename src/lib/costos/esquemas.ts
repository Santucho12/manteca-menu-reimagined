import { z } from 'zod';
import { centavosDeMonto } from '../gastos/plata';
import { contenidoDeTexto } from '../materia-prima/esquemas';

const CANTIDAD = 'Escribí la cantidad, con coma para los decimales: 250 o 1,5.';
const positivo = (mensaje: string) =>
  z.string().refine((escrito) => contenidoDeTexto(escrito) !== undefined, mensaje);
// El desperdicio puede ser cero: contenidoDeTexto solo acepta mas de cero.
const desperdicioDe = (escrito: string) =>
  escrito.trim() === '0' || escrito.trim() === '' ? 0 : contenidoDeTexto(escrito);

export const esquemaReceta = z.object({
  productoId: z.uuid(),
  presentacionId: z.union([z.literal(''), z.uuid()]),
  rinde: positivo('Escribí cuánto rinde, por ejemplo 40.'),
  desperdicio: z.string().refine((escrito) => {
    const valor = desperdicioDe(escrito);
    return valor !== undefined && valor <= 100;
  }, 'El desperdicio va de 0 a 100 %.'),
  renglones: z
    .array(
      z.object({ insumoId: z.uuid('Elegí un insumo de la lista.'), cantidad: positivo(CANTIDAD) }),
    )
    .min(1, 'Agregá al menos un insumo.'),
});

export const esquemaMargenes = z
  .object({
    objetivo: z.number().int().min(1, 'Va de 1 a 1000 %.').max(1000, 'Va de 1 a 1000 %.'),
    minimo: z.number().int().min(0, 'Va de 0 a 1000 %.').max(1000, 'Va de 0 a 1000 %.'),
  })
  .refine((m) => m.minimo <= m.objetivo, {
    path: ['minimo'],
    message: 'El mínimo no puede ser más que el objetivo.',
  });

// Cuánto es cada forma lo dice el Menú; en Costos se carga solo lo que se suma (la caja).
export const esquemaAgregado = z.object({
  agregado: z
    .string()
    .refine(
      (escrito) => escrito.trim() === '' || centavosDeMonto(escrito) !== undefined,
      'Escribí el monto en pesos, con coma para los centavos: 500 o 1.250,50.',
    ),
});

/** Todas las formas de una categoría juntas: se guardan con un solo botón (pedido 135). */
export const esquemaPackagingDeCategoria = z.object({
  formas: z.array(esquemaAgregado.extend({ presentacionId: z.uuid() })).min(1),
});

export type DatosDePackaging = z.infer<typeof esquemaPackagingDeCategoria>;
export type DatosDeReceta = z.infer<typeof esquemaReceta>;
export type DatosDeMargenes = z.infer<typeof esquemaMargenes>;
export type DatosDeAgregado = z.infer<typeof esquemaAgregado>;

/** Lo que recibe recetas_guardar: los numeros ya leidos. */
export function recetaParaLaBase(datos: DatosDeReceta) {
  return {
    producto_id: datos.productoId,
    presentacion_id: datos.presentacionId === '' ? null : datos.presentacionId,
    rinde: contenidoDeTexto(datos.rinde)!,
    desperdicio_porcentaje: desperdicioDe(datos.desperdicio)!,
    renglones: datos.renglones.map((renglon) => ({
      insumo_id: renglon.insumoId,
      cantidad: contenidoDeTexto(renglon.cantidad)!,
    })),
  };
}

export function agregadoParaLaBase(datos: DatosDeAgregado) {
  return { agregado_centavos: centavosDeMonto(datos.agregado) ?? 0 };
}

/** Una preparación (pedido 221): la crema pastelera, con sus insumos y lo que rinde. */
export const esquemaPreparacion = z.object({
  id: z.union([z.literal(''), z.uuid()]),
  nombre: z.string().trim().min(1, 'Escribí el nombre.').max(100, 'Hasta 100 caracteres.'),
  unidad: z.enum(['g', 'ml', 'unidad'], 'Elegí en qué se mide.'),
  rinde: positivo('Escribí cuánto rinde, por ejemplo 1000.'),
  renglones: esquemaReceta.shape.renglones,
});
export type DatosDePreparacion = z.infer<typeof esquemaPreparacion>;

export function preparacionParaLaBase(datos: DatosDePreparacion) {
  return {
    id: datos.id === '' ? null : datos.id,
    nombre: datos.nombre,
    unidad_de_uso: datos.unidad,
    rinde: contenidoDeTexto(datos.rinde)!,
    renglones: datos.renglones.map((renglon) => ({
      insumo_id: renglon.insumoId,
      cantidad: contenidoDeTexto(renglon.cantidad)!,
    })),
  };
}
