import { z } from 'zod';

/**
 * Si lo que viene en la dirección es el id de una fila. Lo que no lo es (un enlace mal copiado)
 * se responde con «No encontramos esta página» antes de pedirle nada a la base (pedido 213).
 */
export const esId = (texto: string): boolean => z.uuid().safeParse(texto).success;
