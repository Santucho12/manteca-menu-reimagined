import { z } from 'zod';
import { centavosDeMonto } from '../gastos/plata';
import { esquemaProveedor } from './esquemas';

/**
 * Lo que se le compra a un proveedor: una forma de compra de Materia prima y su precio de
 * referencia, que se cargan desde Proveedores (Santiago, 2026-11-24, pedido 114).
 */
const precio = z
  .string()
  .refine(
    (escrito) => escrito.trim() === '' || centavosDeMonto(escrito) !== undefined,
    'Escribí el precio en pesos, con coma para los centavos: 32.000 o 1.250,50.',
  );

const union = z.object({
  formaId: z.uuid('Elegí el insumo y cómo se compra.'),
  precio,
});

export const esquemaUnionesNuevas = z.object({
  uniones: z
    .array(union)
    .min(1, 'Agregá al menos una.')
    .max(20, 'Cargá hasta 20 de una vez.')
    .refine(
      (uniones) => new Set(uniones.map((u) => u.formaId)).size === uniones.length,
      'Hay una forma de compra repetida.',
    ),
});

// Al cargar el proveedor es opcional: una fila sin elegir no se guarda (Santiago, 2026-11-24).
const unionOpcional = z
  .object({ formaId: z.union([z.literal(''), z.uuid()]), precio })
  .refine((u) => u.formaId !== '' || u.precio.trim() === '', {
    message: 'Elegí qué le comprás.',
    path: ['formaId'],
  });

const elegidas = <T extends { formaId: string }>(uniones: T[]) =>
  uniones.filter((u) => u.formaId !== '');

export const esquemaUnionesDelAlta = z.object({
  uniones: z
    .array(unionOpcional)
    .max(20, 'Cargá hasta 20 de una vez.')
    .refine((uniones) => {
      const ids = elegidas(uniones).map((u) => u.formaId);
      return new Set(ids).size === ids.length;
    }, 'Hay una forma de compra repetida.'),
});

export const esquemaPrecioDeUnion = z.object({ precio });

export type DatosDeUnionesNuevas = z.infer<typeof esquemaUnionesNuevas>;
export type DatosDePrecioDeUnion = z.infer<typeof esquemaPrecioDeUnion>;
export type DatosDeUnionesDelAlta = z.infer<typeof esquemaUnionesDelAlta>;

/** Solo las filas donde se eligió qué le comprás. */
export function unionesElegidas(datos: DatosDeUnionesDelAlta): DatosDeUnionesNuevas {
  return { uniones: elegidas(datos.uniones) };
}

const centavosONulo = (escrito: string) => centavosDeMonto(escrito) ?? null;

/** Las filas que se guardan: el local lo pone la base con la sesion. */
export function unionesParaLaBase(proveedorId: string, datos: DatosDeUnionesNuevas) {
  return datos.uniones.map((u) => ({
    proveedor_id: proveedorId,
    forma_de_compra_id: u.formaId,
    precio_referencia_centavos: centavosONulo(u.precio),
  }));
}

export function precioDeUnionParaLaBase(datos: DatosDePrecioDeUnion) {
  return { precio_referencia_centavos: centavosONulo(datos.precio) };
}

type Forma = { id: string; insumo: string; comoSeCompra: string };

/** El desplegable de qué le comprás: cada insumo en cada presentación de Materia prima. */
export const opcionesDeFormas = (formas: Forma[]) => [
  { valor: '', texto: 'Elegí el insumo y cómo se compra' },
  ...formas.map((f) => ({ valor: f.id, texto: `${f.insumo} · ${f.comoSeCompra}` })),
];

/** Cargar un proveedor: sus datos y, si se sabe, qué se le compra. */
export const esquemaAltaDeProveedor = esquemaProveedor.extend(esquemaUnionesDelAlta.shape);
export type DatosDeAltaDeProveedor = z.infer<typeof esquemaAltaDeProveedor>;

export const textoDeLoQueLeCompras = (cuantas: number) =>
  cuantas === 0
    ? 'Qué le comprás: elegilo abajo'
    : `Le comprás ${cuantas} ${cuantas === 1 ? 'cosa' : 'cosas'}`;

type UnionConInsumo = { activo: boolean; formas_de_compra: { insumos: { nombre: string } } };

/**
 * Lo que se le compra, para la lista: los insumos unidos hoy. Si no tiene ninguno, lo que se
 * escribía a mano antes de elegirlo de Materia prima.
 */
export function resumenDeLoQueLeCompras(escrito: string | null, uniones: UnionConInsumo[]) {
  const nombres = uniones.filter((u) => u.activo).map((u) => u.formas_de_compra.insumos.nombre);
  const distintos = [...new Set(nombres)].sort((a, b) => a.localeCompare(b, 'es'));
  return distintos.length > 0 ? distintos.join(', ') : escrito;
}
