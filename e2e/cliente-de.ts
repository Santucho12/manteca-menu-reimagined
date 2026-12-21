import type { Cliente } from '../src/lib/supabase/cliente';
import { emailDePrueba, type RolDePrueba } from '../tests/cuentas';
import { leerEntornoPruebas } from '../tests/entorno-pruebas';
import { iniciarSesion } from '../tests/iniciar-sesion';

const clientes = new Map<RolDePrueba, Promise<Cliente>>();

/**
 * Un cliente con la sesión de un rol, para dejar en la base lo que la prueba mira en la pantalla.
 * Entra una sola vez por corrida: cada ingreso cuenta contra el límite de Supabase.
 */
export function clienteDe(rol: RolDePrueba): Promise<Cliente> {
  const existente = clientes.get(rol);
  if (existente) return existente;
  const nuevo = iniciarSesion(emailDePrueba(rol), leerEntornoPruebas().CONTRASENA_USUARIOS_PRUEBA);
  clientes.set(rol, nuevo);
  return nuevo;
}
