import { numeroDeLasSecciones } from '../src/lib/acceso/marco';
import { datosDelMarco } from '../src/lib/acceso/servidor';
import { diaEnArgentina } from '../src/lib/fechas';
import { perfilPropio } from '../src/lib/usuarios/consultas';
import { clienteComo } from './sesiones';

/** El número de cada sección en el menú de quien entra; 0 si no lleva. */
export async function numerosDelMenu(
  estado: 'admin' | 'encargado',
): Promise<Record<string, number>> {
  const cliente = await clienteComo(estado);
  const perfil = (await perfilPropio(cliente))!;
  const { enlaces, avisos } = datosDelMarco({ cliente, perfil, estado });
  const leidos = (await avisos) ?? [];
  const hoy = diaEnArgentina(new Date());
  return Object.fromEntries(
    enlaces.map(({ clave }) => [clave, numeroDeLasSecciones(leidos, [clave], null, hoy) ?? 0]),
  );
}
